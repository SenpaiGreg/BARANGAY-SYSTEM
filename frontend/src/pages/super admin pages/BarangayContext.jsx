import { createContext, useContext } from "react";

// Create Barangay Context
export const BarangayContext = createContext();

export const useBarangay = () => {
  const context = useContext(BarangayContext);
  if (!context) {
    throw new Error("useBarangay must be used within SuperAdmin component");
  }
  return context;
};
