import React from 'react';
import { Typography } from '@mui/material';
import { DEFAULT_OFFICIAL_DETAILS, officialDetailText } from './officialDetails';

export default function OfficialAssignments({ officials, officialKey, fontSize }) {
  const lines = officialDetailText(officials, officialKey).split('\n').map((line) => line.trim()).filter(Boolean);
  const totalLength = Object.keys(DEFAULT_OFFICIAL_DETAILS).reduce(
    (sum, key) => sum + officialDetailText(officials, key).length, 0
  );
  const adjustedSize = totalLength > 1100 ? '0.65rem' : totalLength > 900 ? '0.74rem' : fontSize;
  return lines.map((line, index) => (
    <Typography key={index} sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: adjustedSize, lineHeight: 1.2 }}>
      {line}
    </Typography>
  ));
}
