import React, { useEffect, useState, useRef } from "react";
import { useParams } from "react-router-dom";
import { getLiveTripStatusAPI } from "../api/fetchApi";
import Header from "./Header";
import Footer from "./Footer";
import "./TimeLine.css";
import { FaMapMarkerAlt } from "react-icons/fa";


export default function TimeLine() {
  const { tripId } = useParams();

  const [progress, setProgress] = useState(0);
  const [eta, setEta] = useState(null);
  const [currentStop, setCurrentStop] = useState("");
  const [loading, setLoading] = useState(true);

  const intervalRef = useRef(null);

  const [stops, setStops] = useState([]);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");


  useEffect(() => {
    const fetchLiveStatus = async () => {
      try {

        const res = await getLiveTripStatusAPI(tripId);
        const data = res.data;

        const newProgress = data.live_location.progress_percentage || 0;
        setEta(data.live_location.eta_minutes ?? "--");
        setStops(data.stops || []);/*new */
        setProgress(newProgress);
        
        setCurrentStop(data.current_stop || "");
        setLoading(false);

        setStartTime(data.trip_schedule?.start_time || "");
        setEndTime(data.trip_schedule?.end_time || "");


        if (newProgress >= 100 && intervalRef.current) {
          clearInterval(intervalRef.current);
        }

      } catch (error) {
        console.error("Live tracking error:", error);
      }
    };

    fetchLiveStatus();

    intervalRef.current = setInterval(fetchLiveStatus, 5000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };

  }, [tripId]);



  return (
    <div>
      <Header />

      <div className="track-container">
        <h2>🛰 Live Bus Tracking</h2>



        {loading ? (
          <p>Loading live data...</p>
        ) : (
          <>
            <div className="eta-box">
              <strong>ETA:</strong>{" "}
              {progress >= 100 ? "Arrived" : `${eta} minutes`}
            </div>

            <div className="timeline-wrapper-vertical">

  

  {/* Moving Location Icon */}
  <div
    className="bus-icon-move"
    style={{
      top: `${(progress / 100) * 100}%`,
    }}
  >
    <FaMapMarkerAlt />
  </div>
{/* Start Time */}
  {startTime && (
    <div className="timeline-time start-time">
      {startTime}
    </div>
  )}
  {stops.map((stop, index) => {
    const isStart = index === 0;
    const isEnd = index === stops.length - 1;

    return (
      <div key={index} className="timeline-item-live">
        <div className="timeline-visual-live">
          <div
            className="dot-live"
            style={{
              backgroundColor: isStart
                ? "green"
                : isEnd
                ? "red"
                : "#6c757d",
            }}
          ></div>

          {index !== stops.length - 1 && (
            <div className="line-live"></div>
          )}
        </div>

        <div className="timeline-text-live">
          {stop.stop_name}
        </div>

          


      </div>
    );
    
  })}

  {/* End Time */}
  {endTime && (
    <div className="timeline-time end-time">
      {endTime}
    </div>
  )}

</div>

            {currentStop && (
              <div className="current-stop">
                Current Stop: <strong>{currentStop}</strong>
              </div>
            )}
          </>
        )}
      </div>

      <Footer />
    </div>
  );
}