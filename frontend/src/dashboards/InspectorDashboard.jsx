import {KnowledgeAssistant} from "../components/KnowledgeWorkspace";
import { QualityReportPanel, ProposalPanel } from "../components/PricingWorkspace";
import React, { useState, useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import {
    getMyInspections,
    completeInspection
} from "../services/api";
import "../App.css";

export default function InspectorDashboard() {
    const { user, logout } = useContext(AuthContext);
    const navigate = useNavigate();

    const [inspections, setInspections] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    useEffect(() => {
        if (!user || user.role !== "inspector") {
            navigate("/login");
        }
    }, [user, navigate]);

    useEffect(() => {
        if (user?.isVerified) {
            loadInspections();
        }
    }, [user?.isVerified]);

    const loadInspections = async () => {
        try {
            setLoading(true);
            const response = await getMyInspections();
            setInspections(response.data);
        } catch (err) {
            setError("Failed to load inspections");
        } finally {
            setLoading(false);
        }
    };

    const reject = async id => { if(!window.confirm("Reject this inspection? This closes the offer."))return;try{await completeInspection(id,{transactionStatus:"reject"});loadInspections();}catch(e){setError(e.response?.data?.error||"Rejection failed");}};
    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    if (!user?.isVerified) {
        return (
            <div className="dashboard-container">
                <div className="navbar">
                    <h1>AgroConnect - Inspector</h1>
                    <button onClick={handleLogout} className="logout-btn">Logout</button>
                </div>
                <div className="warning" style={{ margin: "20px", padding: "20px", backgroundColor: "#f8d7da", borderRadius: "5px" }}>
                    <h3>⚠️ Account Not Verified</h3>
                    <p>Your account is awaiting verification from the admin. You cannot inspect until verified.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="dashboard-container">
            <div className="navbar">
                <h1>AgroConnect - Inspector Dashboard</h1>
                <button onClick={handleLogout} className="logout-btn">Logout</button>
            </div>

            <div className="tab-content">
                {error && <div className="error-message">{error}</div>}
                {loading && <p>Loading...</p>}

                <KnowledgeAssistant/>
                <h3>My Assigned Inspections</h3>
                {inspections.length === 0 ? (
                    <p>No inspections assigned yet</p>
                ) : (
                    <div className="inspections-list">
                        {inspections.map((inspection) => (
                            <div key={inspection._id} className="inspection-card">
                                <p><strong>Farmer:</strong> {inspection.offerId?.farmerId?.name}</p>
                                <p><strong>Farmer Email:</strong> {inspection.offerId?.farmerId?.email}</p>
                                <p><strong>Farmer Phone:</strong> {inspection.offerId?.farmerId?.phone}</p>
                                <p><strong>Farmer Address:</strong> {inspection.offerId?.farmerId?.address}</p>
                                <p><strong>Mill:</strong> {inspection.offerId?.requirementId?.millOwnerId?.millName}</p>
                                <p><strong>Crop:</strong> {inspection.offerId?.requirementId?.cropId?.name}</p>
                                <p><strong>Quantity Offered:</strong> {inspection.offerId?.approxQuantitySell} units</p>
                                <p><strong>Expected Rate:</strong> ${inspection.offerId?.requirementId?.expectedRate}/unit</p>
                                <p><strong>Status:</strong> <span style={{
                                    color: inspection.isTransactionCompleted ?
                                        (inspection.transactionStatus === "accept" ? "green" : "red") : "orange"
                                }}>
                                    {inspection.isTransactionCompleted ? inspection.transactionStatus.toUpperCase() : "PENDING"}
                                </span></p>

                                {!inspection.isTransactionCompleted && <>
                                  <QualityReportPanel inspection={inspection}/>
                                  <ProposalPanel role="inspector" inspectionId={inspection._id} onSettled={loadInspections}/>
                                  <button className="delete-btn" onClick={()=>reject(inspection._id)}>Reject inspection</button>
                                </>}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
