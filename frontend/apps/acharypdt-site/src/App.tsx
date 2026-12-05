import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { Navbar, Footer, Chatbot, AdminPanel } from './components/SiteComponents';
import Home from './pages/Home';
import NavaSanskritamPage from './pages/NavaSanskritamPage';
import AboutPage from './pages/AboutPage';
import ServicesPage from './pages/ServicesPage';
import ContactPage from './pages/ContactPage';
import BookingPage from './pages/BookingPage';

export default function App() {
  return (
    <HelmetProvider>
      <Router>
        <div className="min-h-screen bg-black text-white selection:bg-white selection:text-black">
          <Navbar />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/nava-sanskritam" element={<NavaSanskritamPage />} />
            <Route path="/booking" element={<BookingPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/admin" element={<AdminPanel />} />
          </Routes>
          <Chatbot />
          <Footer />
        </div>
      </Router>
    </HelmetProvider>
  );
}
