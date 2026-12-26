const HttpError = require("./httpError");
async function request(path, data) {
  const base = process.env.PRICING_SERVICE_URL;
  if (!base) throw new HttpError(503, "Pricing preview service not configured");
  let response;
  try {
    response = await fetch(new URL(path, base), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data), signal: AbortSignal.timeout(5000)
    });
  } catch {
    throw new HttpError(503, "Pricing preview service unavailable");
  }
  if (response.status === 422) {
    const body = await response.json().catch(() => ({}));
    throw new HttpError(422, typeof body.detail === "string" ? body.detail : "Invalid pricing preview input");
  }
  if (!response.ok) throw new HttpError(503, "Pricing preview service unavailable");
  return response.json();
}
module.exports = { preview: data => request("/v1/preview", data), economics: data => request("/v1/economics/preview", data) };
