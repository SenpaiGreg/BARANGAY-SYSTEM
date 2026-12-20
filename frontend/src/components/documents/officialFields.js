export const OFFICIAL_FIELDS = [
  { key: "punong_barangay", label: "Punong Barangay" },
  ...Array.from({ length: 7 }, (_, index) => ({ key: `kagawad_${index + 1}`, label: `Barangay Kagawad ${index + 1}` })),
  { key: "sk_chairman", label: "SK Chairman" },
  { key: "secretary", label: "Secretary" },
  { key: "treasurer", label: "Treasurer" },
];
