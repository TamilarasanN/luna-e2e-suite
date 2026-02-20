import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./Login";
import Builder from "./Builder";
import Deck from "./Deck";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/builder" element={<Builder />} />
      <Route path="/deck/:id" element={<Deck />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
