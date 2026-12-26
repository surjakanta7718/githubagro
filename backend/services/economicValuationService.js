const { PriceQuote, QualityReport, CropVariety } = require("../models/PricingRecord");
const Crop = require("../models/Crop");
const Inspection = require("../models/Inspection");
const { checkId } = require("./inspectionService");
const HttpError = require("./httpError");
const pricing = require("./pricingService");

async function preview(quoteId, body) {
  checkId(quoteId);
  const quote = await PriceQuote.findById(quoteId).lean();
  if (!quote) throw new HttpError(404, "Quote not found");
  if (new Date(quote.expiresAt).getTime() <= Date.now()) throw new HttpError(409, "Quote expired");
  const inspection = await Inspection.findById(quote.inspectionId).lean();
  if (!inspection || inspection.isTransactionCompleted) throw new HttpError(409, "Inspection unavailable");
  const report = await QualityReport.findById(quote.reportId).lean();
  const variety = report && await CropVariety.findById(report.varietyId).lean();
  const crop = variety && await Crop.findById(variety.cropId).lean();
  if (!crop || !["paddy", "rice paddy", "paddy(dhan)", "paddy (dhan)"].includes(String(crop.name).trim().toLowerCase())) throw new HttpError(422, "Milling scenario currently supports paddy only");
  // Explicit whitelist: the caller cannot replace the quote rate or quantity.
  const fields = ["farmerMinimumRate","buyerBudgetRate","processingCostPerKg","buyerLogisticsCostPerKg","farmerChargesPerKg","targetMarginPerKg","farmerBargainingWeight","outputs"];
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(k=>!fields.includes(k))) throw new HttpError(422,"Invalid economic scenario fields");
  const inputs = Object.fromEntries(fields.filter(k=>Object.hasOwn(body,k)).map(k=>[k,body[k]]));
  const result = await pricing.economics({...inputs,quantityKg:report.quantityKg,independentRate:quote.result.normalizedRate});
  return {quoteId:String(quote._id),scenarioOnly:true,...result};
}
module.exports = { preview };
