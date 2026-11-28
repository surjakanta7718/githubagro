import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5050/api";

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        "Content-Type": "application/json"
    }
});

// Add token to requests
api.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Auth APIs
export const registerUser = (userData) => api.post("/auth/register", userData);
export const loginUser = (credentials) => api.post("/auth/login", credentials);

// Admin APIs
export const getAllUsers = () => api.get("/admin/users");
export const verifyUser = (userId, isVerified) => api.put(`/admin/users/${userId}/verify`, { isVerified });
export const createCrop = (cropData) => api.post("/admin/crops", cropData);
export const getAllCrops = () => api.get("/admin/crops");
export const deleteCrop = (cropId) => api.delete(`/admin/crops/${cropId}`);

// Mill Requirement APIs
export const createMillRequirement = (data) => api.post("/mill-requirements/create", data);
export const getMyRequirements = () => api.get("/mill-requirements/my-requirements");
export const getAllActiveRequirements = () => api.get("/mill-requirements/active-requirements");
export const updateRequirementStatus = (requirementId, status) =>
    api.put(`/mill-requirements/${requirementId}/status`, { status });
export const updateRequiredQuantity = (requirementId, reduction) =>
    api.put(`/mill-requirements/${requirementId}/quantity`, { reduction });

// Sell Offer APIs
export const createSellOffer = (data) => api.post("/sell-offers/create", data);
export const issueInspectionOtp = (offerId) => api.post(`/sell-offers/${offerId}/inspection-otp`);
export const getMyOffers = () => api.get("/sell-offers/my-offers");
export const getAllPendingOffers = () => api.get("/sell-offers/all-pending");
export const getOfferDetails = (offerId) => api.get(`/sell-offers/${offerId}`);

// Inspection APIs
export const assignInspection = (data) => api.post("/inspections/assign", data);
export const getAllInspections = () => api.get("/inspections/all");
export const getMyInspections = () => api.get("/inspections/my-inspections");
export const getInspectionDetails = (inspectionId) => api.get(`/inspections/${inspectionId}`);
export const completeInspection = (inspectionId, data) =>
    api.put(`/inspections/${inspectionId}/complete`, data);

export default api;

const valuation = "/v1/valuation";
export const getPricingCatalog = () => api.get(valuation+"/catalog");
export const createVariety = data => api.post(valuation+"/varieties",data);
export const createPricingMarket = data => api.post(valuation+"/markets",data);
export const createQualityPolicy = data => api.post(valuation+"/policies",data);
export const importMarketPage = offset => api.post(valuation+"/market-imports",{offset});
export const createQualityReport = (id,data) => api.post(valuation+"/inspections/"+id+"/reports",data);
export const listQualityReports = id => api.get(valuation+"/inspections/"+id+"/reports");
export const createPriceQuote = data => api.post(valuation+"/quotes",data);
export const getPriceQuote = id => api.get(valuation+"/quotes/"+id);
export const createSettlementProposal = id => api.post(valuation+"/quotes/"+id+"/proposals");
export const listSettlementProposals = () => api.get(valuation+"/proposals");
export const approveSettlementProposal = id => api.post(valuation+"/proposals/"+id+"/approvals");
export const economicsPreview = (id,data) => api.post(valuation+"/quotes/"+id+"/economics-preview",data);
export const provisionInspector = data => api.post("/admin/inspectors",data);
export const getMarketHistory = params => api.get(valuation+"/market-history",{params});

export const matchingVarieties=()=>api.get("/v1/matching/varieties");
export const updateMatchingProfile=(id,data)=>api.put("/v1/matching/requirements/"+id+"/profile",data);
export const recommendMills=data=>api.post("/v1/matching/recommendations",data);

export const askKnowledge=data=>api.post("/v1/knowledge/ask",data);
export const ingestKnowledge=data=>api.post("/v1/knowledge/documents",data);
export const listKnowledge=()=>api.get("/v1/knowledge/documents");
export const deactivateKnowledge=id=>api.delete("/v1/knowledge/documents/"+id);

export const runAgroAgent=data=>api.post("/v1/agent/runs",data,{timeout:150000});
