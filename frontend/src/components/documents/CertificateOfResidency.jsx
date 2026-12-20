import React, { forwardRef } from 'react';
import { Box, Typography, Divider } from '@mui/material';
import Logo1 from '../../logo/LOGO BARANGAY.png'; // Barangay logo
import Logo2 from '../../logo/LOGO - QC.png'; // QC logo

const CertificateOfResidency = forwardRef(({ resident, purpose, paperSize = 'A4', controlNumber = '', issuedBy = '', issuedAt = null }, ref) => {
  const issueDate = issuedAt ? new Date(issuedAt) : new Date();
  const today = Number.isNaN(issueDate.getTime()) ? new Date() : issueDate;
  const day = today.getDate();
  const year = today.getFullYear();
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const monthStr = monthNames[today.getMonth()];

  // Format day suffix
  const getDaySuffix = (d) => {
    if (d > 3 && d < 21) return 'th';
    switch (d % 10) {
      case 1: return "st";
      case 2: return "nd";
      case 3: return "rd";
      default: return "th";
    }
  };
  const dayStr = `${day}${getDaySuffix(day)}`;

  const issuedOnStr = `${monthStr} ${day}, ${year}`;

  const validUntilDate = new Date(today);
  validUntilDate.setMonth(validUntilDate.getMonth() + 6);
  const validUntilStr = `${monthNames[validUntilDate.getMonth()]} ${validUntilDate.getDate()}, ${validUntilDate.getFullYear()}`;

  // Preserve exact typed capitalization from Document Details
  const getFullName = () => {
    if (!resident) return '_____________________________';
    if (resident.full_name) return resident.full_name;
    return `${resident.first_name || ''} ${resident.middle_name ? resident.middle_name + ' ' : ''}${resident.last_name || ''}`.trim() || '_____________________________';
  };

  const getAddress = () => {
    if (!resident) return '__________________________________________';
    return resident.address || '__________________________________________';
  };

  const getAge = () => {
    if (!resident) return '_____';
    if (resident.age !== undefined && resident.age !== null && resident.age !== '') {
      return resident.age;
    }
    if (resident.birth_date || resident.birthDate || resident.birthdate) {
      const bDateStr = resident.birth_date || resident.birthDate || resident.birthdate;
      const bDate = new Date(bDateStr);
      if (!isNaN(bDate)) {
        const today = new Date();
        let age = today.getFullYear() - bDate.getFullYear();
        const m = today.getMonth() - bDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < bDate.getDate())) {
          age--;
        }
        return age >= 0 ? age : '_____';
      }
    }
    return '_____';
  };

  const isShort = paperSize === 'Short';

  return (
    <Box
      ref={ref}
      sx={{
        width: isShort ? '215.9mm' : '210mm',
        minHeight: isShort ? '279.4mm' : '297mm',
        backgroundColor: 'white',
        color: 'black',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          width: '210mm',
          minHeight: '297mm',
          padding: '5mm 10mm',
          boxSizing: 'border-box',
          fontFamily: '"Times New Roman", Times, serif',
          transform: isShort ? 'scale(0.94)' : 'none',
          transformOrigin: 'top center',
        }}
      >
        {/* Header */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, px: 2 }}>
          {/* Note: Logos are swapped! QC is left, Barangay is right based on the new image */}
          <img src={Logo2} alt="City Logo" style={{ width: '100px', height: '100px', objectFit: 'contain' }} />
          <Box sx={{ textAlign: 'center' }}>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '1rem' }}>REPUBLIC OF THE PHILIPPINES</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '1.2rem' }}>BARANGAY STO. NIÑO</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.9rem' }}>AREA XXII, DISTRICT IV</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.9rem' }}>50 San Isidro St., Quezon City</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontSize: '0.8rem', mt: 0.5 }}>Tel. No. 8714-80-54</Typography>
          </Box>
          <img src={Logo1} alt="Barangay Logo" style={{ width: '100px', height: '100px', objectFit: 'contain' }} />
        </Box>

        <Divider sx={{ mb: 4, borderColor: 'black', borderWidth: 2 }} />

        <Box sx={{ display: 'flex', gap: '20px' }}>
          {/* Left Sidebar - Barangay Officials */}
          <Box sx={{ width: '35%', borderRight: '2px solid black', pr: '15px' }}>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', textAlign: 'center', mb: 2, fontSize: '1.0rem' }}>
              BARANGAY OFFICIALS
            </Typography>

            <Box sx={{ textAlign: 'center', mb: 1.5 }}>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.9rem' }}>HON. PAOLO E. CONCEPCION</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.8rem' }}>PUNONG BARANGAY</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Overall Chairman Standing Committee</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Katarungang Pambarangay</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Peace & Order, Public Welfare and Safety</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Anti-Drug Abuse Council</Typography>
            </Box>

            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', textAlign: 'center', mb: 1, fontSize: '1.0rem' }}>
              BARANGAY KAGAWAD
            </Typography>

            <Box sx={{ textAlign: 'center', mb: 1 }}>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.85rem' }}>HON. JULIE M. ESTRELLADO</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Ways and Means</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Appropriations & BCPC</Typography>
            </Box>

            <Box sx={{ textAlign: 'center', mb: 1 }}>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.85rem' }}>HON. LIEZL C. REYNA</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Gender and Development</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Ethics</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Violence Against Women and Children</Typography>
            </Box>

            <Box sx={{ textAlign: 'center', mb: 1 }}>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.85rem' }}>HON. WILFREDO DG. CONCEPCION</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Environmental, Sanitation, Beautification, Parks and Playground</Typography>
            </Box>

            <Box sx={{ textAlign: 'center', mb: 1 }}>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.85rem' }}>HON. ERNESTO E. ALCONCER</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Livelihood</Typography>
            </Box>

            <Box sx={{ textAlign: 'center', mb: 1 }}>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.85rem' }}>HON. SHENNA R. GONZALVO-SAMSON</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Education, Arts & Cultural Affairs and Tourisms</Typography>
            </Box>

            <Box sx={{ textAlign: 'center', mb: 1 }}>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.85rem' }}>HON. DR. PETER ANDREW S. DUMANIG</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Health and Human Sanitation</Typography>
            </Box>

            <Box sx={{ textAlign: 'center', mb: 1 }}>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.85rem' }}>HON. ARIEL A. ELIQUEN</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Private/Public Transportation, Communications & Public Utilities</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Public Works and Infrastructure</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Co-Committee on Barangay Anti-Drug Abuse</Typography>
            </Box>

            <Box sx={{ textAlign: 'center', mb: 1 }}>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.85rem' }}>CYRUS JETHRO G. AMARANTO</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.8rem' }}>SK CHAIRMAN</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.75rem', lineHeight: 1.2 }}>Committee on Education Sports & Youth Development</Typography>
            </Box>

            <Box sx={{ textAlign: 'center', mb: 1 }}>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.85rem' }}>CHRISTIE DANGANAN</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.8rem' }}>Secretary</Typography>
            </Box>

            <Box sx={{ textAlign: 'center' }}>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.85rem' }}>MARISOL VILLANUEVA</Typography>
              <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.8rem' }}>Treasurer</Typography>
            </Box>
          </Box>

          {/* Right Content - Certificate Body */}
          <Box sx={{ width: '65%', pl: '10px', pr: '10px' }}>
            <Typography variant="h6" sx={{ textAlign: 'center', fontWeight: 'bold', mb: 3, mt: 1, color: '#0088CC', fontFamily: 'inherit', letterSpacing: 1, fontSize: '1.3rem' }}>
              CERTIFICATION OF RESIDENCY
            </Typography>

            <Box sx={{ lineHeight: 1.5 }}>
              <Typography variant="body1" sx={{ mb: 2, fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.9rem' }}>
                TO WHOM IT MAY CONCERN:
              </Typography>

              <Typography variant="body1" sx={{ mb: 2, fontFamily: 'inherit', textIndent: '40px', fontSize: '0.9rem', textAlign: 'justify' }}>
                This is to certify that <strong>Mr/Ms. {getFullName()}</strong>, <strong>{getAge()} years old, {resident?.civil_status || 'single/married'}</strong>, is a bona fide resident whose address is at <strong>#{getAddress()}</strong>, Barangay Sto. Niño, QC.
              </Typography>

              <Typography variant="body1" sx={{ mb: 2, fontFamily: 'inherit', textIndent: '40px', fontSize: '0.9rem', textAlign: 'justify' }}>
                The undersigned has certified that after a reasonable inquiry, I have verified the authenticity of barangay residency showing that the applicant is currently residing and has been in the barangay for at least (6) months/years prior to the application of this Affidavit of Residency.
              </Typography>

              <Typography variant="body1" sx={{ mb: 3, fontFamily: 'inherit', textIndent: '40px', fontSize: '0.9rem', textAlign: 'justify' }}>
                This certification is issued upon the request of the above-named person as a supporting document for <strong>{purpose ? purpose : '________________________________________'}</strong>.
              </Typography>

              <Typography variant="body1" sx={{ mb: 3, fontFamily: 'inherit', textIndent: '40px', fontSize: '0.9rem' }}>
                Issued this <strong>{dayStr}</strong> day of <strong>{monthStr}</strong> {year}, at Barangay Sto. Niño, District IV, Quezon City.
              </Typography>

              {/* Thumbmarks & Signature */}
              <Box sx={{ display: 'flex', mb: 4, mt: 2, pl: 2 }}>
                <Box sx={{ display: 'flex', gap: '20px' }}>
                  <Box sx={{ width: '70px', height: '90px', border: '1px solid black', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Typography sx={{ fontStyle: 'italic', fontSize: '0.6rem', color: 'gray' }}>Thumbmark</Typography>
                  </Box>
                  <Box sx={{ width: '70px', height: '90px', border: '1px solid black', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Typography sx={{ fontStyle: 'italic', fontSize: '0.6rem', color: 'gray' }}>Thumbmark</Typography>
                  </Box>
                </Box>
              </Box>

              <Box sx={{ width: '60%', borderBottom: '1px solid black', mb: 0.5 }} />
              <Typography sx={{ fontStyle: 'italic', fontSize: '0.75rem', mb: 3, pl: 2 }}>Applicant's Signature</Typography>

              {/* Footer details */}
              <Box sx={{ fontSize: '0.7rem', lineHeight: 1.2, mb: 2 }}>
                <Box sx={{ display: 'flex', mb: 0.5 }}>
                  <Typography sx={{ fontSize: '0.7rem', width: '70px' }}>Issued at:</Typography>
                  <Typography sx={{ fontSize: '0.7rem', fontWeight: 'bold' }}>Barangay Sto. Niño Hall</Typography>
                </Box>
                <Box sx={{ display: 'flex', mb: 0.5 }}>
                  <Typography sx={{ fontSize: '0.7rem', width: '70px' }}>Issued on:</Typography>
                  <Typography sx={{ fontSize: '0.7rem', fontWeight: 'bold' }}>{issuedOnStr}</Typography>
                </Box>
                <Box sx={{ display: 'flex' }}>
                  <Typography sx={{ fontSize: '0.7rem', width: '70px' }}>Valid Until:</Typography>
                  <Typography sx={{ fontSize: '0.7rem', fontWeight: 'bold' }}>{validUntilStr} </Typography>
                </Box>
              </Box>

              <ul style={{ paddingLeft: '15px', margin: '0 0 15px 0', fontSize: '0.65rem', fontStyle: 'italic', lineHeight: 1.3 }}>
                <li>This certification document is not valid without Official Barangay Dry Seal, Barangay Chairman/Officials Signature/Stamp</li>
                <li>Officials and applicants who will submit false certification or documents shall be held liable for administrative/criminal liabilities.</li>
              </ul>

              <Box sx={{ display: 'flex', justifyContent: 'flex-end', fontSize: '0.65rem', mb: 1 }}>
                <Box sx={{ width: '240px' }}>
                  <Typography sx={{ fontSize: '0.65rem', mb: 0.5 }}>
                    <strong>Prepared by:</strong> {issuedBy || 'Authorized Barangay Staff'}
                  </Typography>
                  <Typography sx={{ fontSize: '0.65rem', mb: 0.5 }}>
                    <strong>Reference No.:</strong> {controlNumber || 'Pending Server Issuance'}
                  </Typography>
                  <Typography sx={{ fontSize: '0.65rem' }}>
                    <strong>Document File:</strong> CERT-RES-{year}
                  </Typography>
                </Box>
              </Box>

              {/* Footer Notes */}
              <Box sx={{ mt: 2 }}>
                <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', color: '#0088CC', fontSize: '0.6rem', mb: 0.5 }}>
                  **Note: Not valid without official barangay seal
                </Typography>
                <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', color: '#0088CC', fontSize: '0.6rem', textAlign: 'right' }}>
                  Truly I tell you, whatever you did for one of the least of these brothers and sisters of mine, you did for me" ..... Matthew 25:40
                </Typography>
              </Box>

            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
});

CertificateOfResidency.displayName = 'CertificateOfResidency';

export default CertificateOfResidency;
