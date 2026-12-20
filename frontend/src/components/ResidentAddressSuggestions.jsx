import React, { useMemo } from "react";
import { Autocomplete, TextField } from "@mui/material";

export default function ResidentAddressSuggestions({ residents, field, value, onType, onSelect, sx, error }) {
  const addresses = useMemo(() => {
    const unique = new Map();
    residents.forEach((resident) => {
      const house = String(resident.house_block_lot_no || "").trim();
      const street = String(resident.street_purok_sitio_subd || "").trim();
      if (!house || !street) return;
      const key = `${house.toLocaleLowerCase()}|${street.toLocaleLowerCase()}`;
      if (!unique.has(key)) unique.set(key, { house, street, key });
    });
    return [...unique.values()];
  }, [residents]);

  return (
    <Autocomplete
      freeSolo
      options={addresses}
      inputValue={value || ""}
      value={null}
      getOptionLabel={(option) => typeof option === "string" ? option : option[field]}
      filterOptions={(options, { inputValue }) => {
        const query = inputValue.trim().toLocaleLowerCase();
        if (!query) return [];
        return options.filter(({ house, street }) => `${house} ${street}`.toLocaleLowerCase().includes(query)).slice(0, 20);
      }}
      onInputChange={(_, text, reason) => { if (reason === "input") onType(text); }}
      onChange={(_, option) => { if (option && typeof option !== "string") onSelect(option); }}
      renderOption={(props, option) => <li {...props} key={option.key}>{option.house} - {option.street}</li>}
      renderInput={(params) => <TextField {...params} fullWidth variant="outlined" sx={sx} error={error} />}
    />
  );
}
