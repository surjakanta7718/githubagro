const pricingService = require("../services/pricingService");
exports.preview = async (req, res, next) => {
  try {
    const result = await pricingService.preview(req.body);
    res.set("Cache-Control", "no-store").json({ preview: true, data: result });
  } catch (error) { next(error); }
};
