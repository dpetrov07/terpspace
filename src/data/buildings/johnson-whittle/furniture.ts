import { furniture as shared } from "../pyon-chen/furniture";

// Both halls use the same published furnishings diagram; retain separate hall IDs for the editor.
export const furniture = {
  "johnson-whittle-adjustable-bed": { ...shared["pyon-chen-adjustable-bed"], id: "johnson-whittle-adjustable-bed", buildingId: "johnson-whittle", mattressId: "johnson-whittle-xl-mattress" },
  "johnson-whittle-xl-mattress": { ...shared["pyon-chen-xl-mattress"], id: "johnson-whittle-xl-mattress", buildingId: "johnson-whittle" },
  "johnson-whittle-desk": { ...shared["pyon-chen-desk"], id: "johnson-whittle-desk", buildingId: "johnson-whittle" },
  "johnson-whittle-chair": { ...shared["pyon-chen-chair"], id: "johnson-whittle-chair", buildingId: "johnson-whittle" },
  "johnson-whittle-dresser": { ...shared["pyon-chen-dresser"], id: "johnson-whittle-dresser", buildingId: "johnson-whittle" },
} as const;
