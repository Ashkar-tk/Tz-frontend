import React, { use, useEffect, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { FaBus, FaClock, FaLongArrowAltRight, FaHeart, FaRupeeSign, FaCheckCircle, FaDownload, FaBan } from 'react-icons/fa';
import { searchBusAPI, initiatePaymentAPI, verifyPaymentAPI, toggleFavoriteAPI, myFavoritesAPI } from '../api/fetchApi';
import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import { toast } from 'react-toastify';
import { IoTicketOutline } from "react-icons/io5";
import { IoLocationSharp } from "react-icons/io5";
import Header from './Header';
import Footer from './Footer';
import './SearchResults.css';

const BRAND_RED = "#D32F2F";

export default function SearchResults() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const fromQuery = searchParams.get('from');
    const toQuery = searchParams.get('to');

    const [buses, setBuses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [favorites, setFavorites] = useState([]);
    

    const [showBookModal, setShowBookModal] = useState(false);
    const [bookingStep, setBookingStep] = useState('select');
    const [selectedBus, setSelectedBus] = useState(null);
    const [bookingStops, setBookingStops] = useState([]);

    const [bookFrom, setBookFrom] = useState('');
    const [bookTo, setBookTo] = useState('');
    const [ticketPrice, setTicketPrice] = useState(0);
    const [generatedTicket, setGeneratedTicket] = useState(null);



    useEffect(() => {
        fetchBuses();
        fetchFavorites();
    }, [fromQuery, toQuery]);

    const fetchFavorites = async () => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            const res = await myFavoritesAPI();
            if (res.status === 200) {
                setFavorites(res.data.map(route => route.id));
            }
        } catch (error) {
            console.error("Failed to fetch favorites:", error);
        }
    };

    const fetchBuses = async () => {
        setLoading(true);
        try {
            const response = await searchBusAPI(fromQuery, toQuery);
            if (response.status === 200) {
                setBuses(response.data);
            }
        } catch (error) {
            console.error("Search failed", error);
        } finally {
            setLoading(false);
        }
    };


    const handleToggleFavorite = async (routeId) => {
        const token = localStorage.getItem('token');
        if (!token) {
            toast.warning("⚠️ Please login to favorite routes.");
            navigate('/login');
            return;
        }
        try {
            const res = await toggleFavoriteAPI(routeId);
            if (res.status === 200 || res.status === 201) {
                if (res.data.is_favorite) {
                    setFavorites(prev => [...prev, routeId]);
                    toast.success("Added to favorites!");
                } else {
                    setFavorites(prev => prev.filter(id => id !== routeId));
                    toast.info("Removed from favorites.");
                }
            }
        } catch (error) {
            toast.error("Failed to update favorites.");
            console.error(error);
        }
    };

    const handleBookClick = (bus) => {
        const token = localStorage.getItem('token');
        const role = localStorage.getItem('role');
        if (!token) {
            toast.warning("⚠️ Please login to book tickets.");
            navigate('/login');
            return;
        }
        if (role === 'bus') {
            toast.warning("Bus operators cannot book tickets.");
            return;
        }

        if (bus.effective_status === 'closed_today') {
            toast.error("Booking is closed for today on this route.");
            return;
        }
        if (bus.effective_status === 'closed_permanently') {
            toast.error("This route is permanently closed.");
            return;
        }
        if (bus.is_booking_open === false) {
            toast.error("Booking is currently closed for this bus.");
            return;
        }
        setSelectedBus(bus);
        setBookingStep('select');

        const startNode = { name: bus.start_location, type: 'start' };
        const endNode = { name: bus.end_location, type: 'end' };
        const intermediateNodes = (bus.stop_list || []).map(s => ({ name: s.location_name, type: 'stop' }));
        const fullPath = [startNode, ...intermediateNodes, endNode];

        setBookingStops(fullPath);
        setBookFrom(fromQuery || bus.start_location);
        setBookTo(toQuery || bus.end_location);
        setShowBookModal(true);
    };

    useEffect(() => {
        if (bookFrom && bookTo && bookingStops.length > 0) {
            const fromIdx = bookingStops.findIndex(s => s.name === bookFrom);
            const toIdx = bookingStops.findIndex(s => s.name === bookTo);
            const stopsCount = Math.abs(toIdx - fromIdx);
            setTicketPrice(stopsCount * 15 + 20);
        }
    }, [bookFrom, bookTo, bookingStops]);

    const handleConfirmPay = async () => {
        if (!bookFrom || !bookTo) return toast.error("Please select boarding/dropping points.");
        try {
            const orderResponse = await initiatePaymentAPI(ticketPrice);
            if (orderResponse.status !== 200) return toast.error("Error initiating payment.");
            const { order_id, amount, key } = orderResponse.data;

            const options = {
                key: key,
                amount: amount,
                currency: "INR",
                name: "TravelSync Bus",
                description: `Ticket: ${selectedBus.bus_name}`,
                order_id: order_id,
                handler: async function (response) {
                    const verificationPayload = {
                        razorpay_order_id: response.razorpay_order_id,
                        razorpay_payment_id: response.razorpay_payment_id,
                        razorpay_signature: response.razorpay_signature,
                        route_id: selectedBus.id,
                        from: bookFrom,
                        to: bookTo,
                        price: ticketPrice
                    };
                    try {
                        const verifyResponse = await verifyPaymentAPI(verificationPayload);
                        if (verifyResponse.status === 201) {
                            setGeneratedTicket({
                                id: verifyResponse.data.ticket_id,
                                bus: verifyResponse.data.bus_name,
                                from: verifyResponse.data.from,
                                to: verifyResponse.data.to,
                                price: ticketPrice,
                                date: verifyResponse.data.date
                            });
                            setBookingStep('success');
                        }
                    } catch (error) { toast.error("Payment Verification Failed."); }
                },
                theme: { color: BRAND_RED }
            };
            const rzp1 = new window.Razorpay(options);
            rzp1.open();
        } catch (error) { toast.error("Payment Gateway Error"); }
    };

    const handleDownloadPDF = async () => {
        if (!generatedTicket) return;
        try {
            const doc = new jsPDF();
            doc.setFillColor(211, 47, 47);
            doc.rect(0, 0, 210, 40, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(22);
            doc.text("TravelSync Bus Ticket", 105, 25, { align: "center" });

            doc.setTextColor(0, 0, 0);
            doc.setFontSize(14);
            let yPos = 60;
            doc.text(`Ticket ID: ${generatedTicket.id}`, 20, yPos);
            yPos += 10;
            doc.text(`Date: ${generatedTicket.date}`, 20, yPos);
            yPos += 10;
            doc.text(`Bus: ${generatedTicket.bus}`, 20, yPos);

            yPos += 20;
            doc.text("Route Details:", 20, yPos);
            yPos += 10;
            doc.text(`From: ${generatedTicket.from}`, 20, yPos);
            yPos += 10;
            doc.text(`To: ${generatedTicket.to}`, 20, yPos);

            yPos += 20;
            doc.setTextColor(0, 128, 0);
            doc.text(`Amount Paid: ₹${generatedTicket.price}`, 20, yPos);

            const qrDataUrl = await QRCode.toDataURL(generatedTicket.id);
            doc.addImage(qrDataUrl, 'PNG', 130, 50, 60, 60);
            doc.save(`Ticket_${generatedTicket.id}.pdf`);
        } catch (err) { toast.error("Failed to generate PDF."); }
    };


    
    return (
        <div className="search-results-page">
            <Header />

            <div className="search-summary-bar">
                <div className="custom-container">
                    <h5 className="search-summary-title">
                        Results: <span className="location-text">{fromQuery}</span>
                        <FaLongArrowAltRight className="arrow-icon" />
                        <span className="location-text">{toQuery}</span>
                    </h5>
                </div>
            </div>

            <div className="custom-container main-content">
                {loading ? (
                    <div className="loader-container"><div className="custom-spinner"></div></div>
                ) : buses.length > 0 ? (
                    <div className="bus-list">
                        {buses.map((route) => (
                            <div className="bus-card-custom" key={route.id}>
                                <div className="bus-info-grid">
                                    <div className="bus-name-section">
                                        <h5 className="bus-name-title">{route.bus_name}</h5>
                                        <small className="route-id">Route ID: #{route.id}</small>
                                    </div>

                                    <div className="journey-visual-section">
                                        <div className="journey-stop text-left">
                                            <div className="location-display">{route.start_location}</div>
                                            <small className="text-muted">{route.trips[0]?.start_time?.slice(0, 5)}</small>
                                        </div>
                                        <div className="bus-icon-wrapper-custom">
                                            <div className="visual-separator"></div>
                                            <FaBus className="bus-icon" />
                                        </div>
                                        <div className="journey-stop text-right">
                                            <div className="location-display">{route.end_location}</div>
                                            <small className="text-muted">{route.trips[0]?.end_time?.slice(0, 5)}</small>
                                        </div>
                                    </div>

                                    <div className="action-section">
                                        <button
                                            className={`live-timeline-btn-custom ${(!route.is_booking_open || route.effective_status !== 'active') ? 'disabled-btn' : ''}`}
                                            style={{ borderRadius: '29px', opacity: (!route.is_booking_open || route.effective_status !== 'active') ? 0.6 : 1 }}
                                            onClick={() => navigate(`/track/${route.id}`)}
                                            disabled={!route.is_booking_open || route.effective_status !== 'active'}
                                        >
                                            <IoLocationSharp className="btn-icon-inside" /> Track Bus
                                        </button>
                                        <div
                                            className='heart-button btn btn-light'
                                            onClick={() => handleToggleFavorite(route.id)}
                                            style={{ cursor: 'pointer' }}
                                        >
                                            <FaHeart style={{ color: favorites.includes(route.id) ? "red" : "#ccc" }} />
                                        </div>
                                    </div>
                                </div>

                                <div className="schedules-footer">
                                    <div className="schedule-info-group">
                                        <small className="schedule-label">Schedules:</small>
                                        <div className="badge-group">
                                            {route.trips.map((t, i) => (
                                                <span key={i} className="schedule-badge-custom">
                                                    <FaClock /> {t.start_time?.slice(0, 5)}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="booking-btn-wrapper">
                                        <button
                                            className={`take-ticket-btn  ${(!route.is_booking_open || route.effective_status !== 'active') ? 'disabled-btn' : ''}`}
                                            onClick={() => handleBookClick(route)}
                                            disabled={!route.is_booking_open || route.effective_status !== 'active'}
                                            style={{ borderRadius: '29px' }}
                                        >
                                            {route.effective_status === 'closed_today' ? <><FaBan /> Closed Today</> :
                                                route.effective_status === 'closed_permanently' ? <><FaBan /> Route Closed</> :
                                                    !route.is_booking_open ? <><FaBan /> Closed</> :
                                                        <><IoTicketOutline /> Take Ticket</>}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="no-results">
                        <FaBus className="empty-icon" />
                        <h4>No buses found.</h4>
                        <Link className="back-btn" to={'/'}>Go Back</Link>
                    </div>
                )}
            </div>

            {/* Booking Modal */}
            {showBookModal && (
                <div className="modal-overlay" onClick={() => setShowBookModal(false)}>
                    <div className="modal-box" onClick={e => e.stopPropagation()}>
                        <div className="modal-header-custom">
                            <h3 className="m-0">{bookingStep === 'select' ? 'Generate Ticket' : 'Booking Confirmed!'}</h3>
                            <button className="close-btn" onClick={() => setShowBookModal(false)}>&times;</button>
                        </div>
                        <div className="modal-body-custom">
                            {bookingStep === 'select' ? (
                                <div className="selection-step">
                                    <h5 className="text-center text-danger fw-bold mb-4">{selectedBus?.bus_name}</h5>
                                    <div className="input-grid">
                                        <div className="input-group">
                                            <label>Boarding</label>
                                            <select value={bookFrom} onChange={(e) => setBookFrom(e.target.value)}>
                                                {bookingStops.map((stop, idx) => (
                                                    <option key={idx} value={stop.name}>{stop.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="input-group">
                                            <label>Dropping</label>
                                            <select value={bookTo} onChange={(e) => setBookTo(e.target.value)}>
                                                {bookingStops.map((stop, idx) => {
                                                    const fromIdx = bookingStops.findIndex(s => s.name === bookFrom);
                                                    return <option key={idx} value={stop.name} disabled={idx <= fromIdx}>{stop.name}</option>
                                                })}
                                            </select>
                                        </div>
                                    </div>
                                    <div className="fare-footer">
                                        <div className="fare-info">
                                            <small>Total Fare</small>
                                            <div className="price-tag"><FaRupeeSign />{ticketPrice}</div>
                                        </div>
                                        <button className="pay-btn" onClick={handleConfirmPay}>Pay & Book</button>
                                    </div>
                                </div>
                            ) : (
                                <div className="success-step text-center">
                                    <FaCheckCircle className="text-success mb-3" style={{ fontSize: '3rem' }} />
                                    <h4>Payment Successful</h4>
                                    <div className="ticket-success-card text-start">
                                        <div className="ticket-success-header">
                                            <h5 className="mb-0 fw-bold">{generatedTicket?.bus}</h5>
                                        </div>
                                        <div className="ticket-success-body">
                                            <div className="ticket-info">
                                                <div className="info-row"><span>From:</span> <strong>{generatedTicket?.from}</strong></div>
                                                <div className="info-row"><span>To:</span> <strong>{generatedTicket?.to}</strong></div>
                                                <div className="info-row"><span>Paid:</span> <strong className="text-success">₹{generatedTicket?.price}</strong></div>
                                            </div>
                                            <div className="ticket-qr">
                                                <img src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${generatedTicket?.id}`} alt="QR" />
                                            </div>
                                        </div>
                                    </div>
                                    <div className="success-actions d-flex gap-2 justify-content-center mt-4">
                                        <button className="btn-secondary-custom" onClick={() => setShowBookModal(false)}>Close</button>
                                        <button className="btn-primary-custom" onClick={handleDownloadPDF}><FaDownload /> PDF</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <Footer />
        </div>
    );
}