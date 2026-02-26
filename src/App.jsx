import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import { useState, useEffect } from 'react';
import 'react-toastify/dist/ReactToastify.css';
import 'bootstrap/dist/css/bootstrap.min.css';


// IMPORTS
import AuthPage from './components/AuthPage';
import BusRegister from './components/BusRegister';
import BusPanel from './components/BusPanel';
import Home from './components/Home';
import AddBusRoutes from './components/AddRoutes';
import SearchResults from './components/SearchResults';
import TicketPages from './components/TicketPages';
import BusTickets from './components/BusTickets';
import ChatBoat from './components/ChatBoat';
import ChatBotIcon from './components/ChatBotIcon';
import ForgotPassword from './components/ForgotPassword';
import ResetPassword from './components/ResetPassword';
import Preload from './components/Preload';
import MyTickets from './components/MyTickets';
import MyBuses from './components/MyBuses';

import LiveTrackPage from "./components/TimeLine";
import TimeLine from './components/TimeLine';
function App() {

  const [preload, setPreload] = useState(true)

  useEffect(() => {
    setTimeout(() => {
      setPreload(false)
    }, 2000)
  }, [])

  return (
    <>
      <BrowserRouter>
        <ToastContainer position="top-center" autoClose={3000} />
        <ChatBotIcon />
        <Routes>
          {/* --- CHANGE 1: Home is now the landing page --- */}
          <Route path="/" element={preload ? <Preload /> : <Home />} />

          {/* --- CHANGE 2: AuthPage is moved to '/login' --- */}
          <Route path="/login" element={<AuthPage />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:uid/:token" element={<ResetPassword />} />

          {/* Other Routes remain the same */}
          <Route path="/bus-register" element={<BusRegister />} />
          <Route path="/bus-panel" element={<BusPanel />} />
          <Route path="/add-bus-routes" element={<AddBusRoutes />} />

          <Route path="/search-results" element={<SearchResults />} />
          <Route path="/tickets" element={<TicketPages />} />
          <Route path="/my-tickets" element={<MyTickets />} />
          <Route path="/my-buses" element={<MyBuses />} />
          <Route path="/bus-tickets" element={<BusTickets />} />
          <Route path="/chatbot" element={<ChatBoat />} />

          <Route path="/track/:tripId" element={<TimeLine />} />
        </Routes>
      </BrowserRouter>

    </>

  )
}

export default App;