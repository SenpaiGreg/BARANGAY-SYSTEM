import React, { forwardRef } from 'react';
import { Box, Typography, Divider } from '@mui/material';
import Logo1 from '../../logo/LOGO BARANGAY.png';
import Logo2 from '../../logo/LOGO - QC.png';
import OfficialName from './OfficialName';
import OfficialAssignments from './OfficialAssignments';

const CertificateOfIndigency = forwardRef(({ resident, purpose, paperSize = 'A4', controlNumber = '', issuedBy = '', issuedAt = null, officials = {}, phone = '' }, ref) => {
  const issueDate = issuedAt ? new Date(issuedAt) : new Date();
  const today = Number.isNaN(issueDate.getTime()) ? new Date() : issueDate;
  const day = today.getDate();
  const year = today.getFullYear();
  // Format day with 'th', 'st', 'nd', 'rd'
  const nth = function(d) {
    if (d > 3 && d < 21) return 'th';
    switch (d % 10) {
      case 1:  return "st";
      case 2:  return "nd";
      case 3:  return "rd";
      default: return "th";
    }
  }
  const dayStr = `${day}${nth(day)}`;
  const monthStr = today.toLocaleDateString('en-US', { month: 'long' });

  const getFullName = () => {
    if (!resident) return '___________________________';
    if (resident.full_name) return resident.full_name;
    return `${resident.first_name || ''} ${resident.middle_name ? resident.middle_name + ' ' : ''}${resident.last_name || ''}`.trim() || '___________________________';
  };

  const getAddress = () => {
    if (!resident) return '__________________________________________';
    return resident.address || '__________________________________________';
  };

  const isShort = paperSize === 'Short';
  const pageLayout = isShort
    ? { width: '215.9mm', height: '279.4mm', contentHeight: '210mm', footerPadding: 1 }
    : { width: '210mm', height: '297mm', contentHeight: '225mm', footerPadding: 1 };

  return (
    <Box
      ref={ref}
      sx={{
        width: pageLayout.width,
        minHeight: pageLayout.height,
        backgroundColor: 'white',
        color: 'black',
        boxSizing: 'border-box',
        overflow: 'visible',
      }}
    >
      <Box
        sx={{
          width: pageLayout.width,
          minHeight: pageLayout.height,
          padding: '5mm 10mm',
          boxSizing: 'border-box',
          fontFamily: '"Times New Roman", Times, serif',
        }}
      >
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, px: 2 }}>
        <img src={Logo1} alt="Barangay Logo" style={{ width: '100px', height: '100px', objectFit: 'contain' }} />
        <Box sx={{ textAlign: 'center' }}>
          <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '1rem' }}>REPUBLIC OF THE PHILIPPINES</Typography>
          <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '1.2rem' }}>BARANGAY STO. NIÑO</Typography>
          <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.9rem' }}>AREA XXII, DISTRICT IV</Typography>
          <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.9rem' }}>50 San Isidro St., Quezon City</Typography>
          <Typography sx={{ fontFamily: 'inherit', fontSize: '0.8rem', mt: 0.5 }}>Tel. No. {phone || '8714-80-54'}</Typography>
        </Box>
        <img src={Logo2} alt="City Logo" style={{ width: '100px', height: '100px', objectFit: 'contain' }} />
      </Box>

      <Divider sx={{ mb: 2.5, borderColor: 'black', borderWidth: 2 }} />

      <Box sx={{ display: 'flex', gap: '12px' }}>
        {/* Left Sidebar - Barangay Officials */}
        <Box sx={{ width: '40%', flexShrink: 0, borderRight: '2px solid black', pr: '10px' }}>
          <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', textAlign: 'center', mb: 2, fontSize: '0.95rem' }}>
            BARANGAY OFFICIALS
          </Typography>

          <Box sx={{ textAlign: 'center', mb: 1.5 }}>
            <OfficialName name={officials.punong_barangay} fontSize="0.96rem" />
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.75rem' }}>PUNONG BARANGAY</Typography>
            <OfficialAssignments officials={officials} officialKey="punong_barangay" fontSize="0.82rem" />
          </Box>

          <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', textAlign: 'center', mb: 1, fontSize: '0.95rem' }}>
            BARANGAY KAGAWAD
          </Typography>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <OfficialName name={officials.kagawad_1} fontSize="0.96rem" />
            <OfficialAssignments officials={officials} officialKey="kagawad_1" fontSize="0.82rem" />
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <OfficialName name={officials.kagawad_2} fontSize="0.96rem" />
            <OfficialAssignments officials={officials} officialKey="kagawad_2" fontSize="0.82rem" />
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <OfficialName name={officials.kagawad_3} fontSize="0.96rem" />
            <OfficialAssignments officials={officials} officialKey="kagawad_3" fontSize="0.82rem" />
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <OfficialName name={officials.kagawad_4} fontSize="0.96rem" />
            <OfficialAssignments officials={officials} officialKey="kagawad_4" fontSize="0.82rem" />
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <OfficialName name={officials.kagawad_5} fontSize="0.96rem" />
            <OfficialAssignments officials={officials} officialKey="kagawad_5" fontSize="0.82rem" />
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <OfficialName name={officials.kagawad_6} fontSize="0.96rem" />
            <OfficialAssignments officials={officials} officialKey="kagawad_6" fontSize="0.82rem" />
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <OfficialName name={officials.kagawad_7} fontSize="0.96rem" />
            <OfficialAssignments officials={officials} officialKey="kagawad_7" fontSize="0.82rem" />
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <OfficialName name={officials.sk_chairman} fontSize="0.96rem" />
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.75rem' }}>SK CHAIRMAN</Typography>
            <OfficialAssignments officials={officials} officialKey="sk_chairman" fontSize="0.82rem" />
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <OfficialName name={officials.secretary} fontSize="0.96rem" />
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.75rem' }}>Secretary</Typography>
          </Box>

          <Box sx={{ textAlign: 'center' }}>
            <OfficialName name={officials.treasurer} fontSize="0.96rem" />
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.75rem' }}>Treasurer</Typography>
          </Box>
        </Box>

        {/* Right Content - Certificate Body */}
        <Box sx={{ flex: 1, minWidth: 0, pl: '8px', pr: '10px' }}>
          <Typography variant="h5" sx={{ textAlign: 'center', fontWeight: 'bold', mb: 3, mt: 2, color: '#0088CC', fontFamily: 'inherit', letterSpacing: 1 }}>
            CERTIFICATE OF INDIGENCY
          </Typography>

          <Box sx={{ lineHeight: 1.8, minHeight: pageLayout.contentHeight, display: 'flex', flexDirection: 'column' }}>
            <Typography variant="body1" sx={{ mb: 2, fontFamily: 'inherit', fontWeight: 'bold', fontSize: '1.15rem' }}>
              TO WHOM IT MAY CONCERN:
            </Typography>
            
            <Typography variant="body1" sx={{ mb: 2, fontFamily: 'inherit', textIndent: '40px', fontSize: '1.15rem' }}>
              This is to endorse to your good office <strong>Mr/Ms. {getFullName()}</strong>, a bona fide resident of this barangay with residential address at {getAddress()}.
            </Typography>

            <Typography variant="body1" sx={{ mb: 2, fontFamily: 'inherit', textAlign: 'justify', textIndent: '40px', fontSize: '1.15rem' }}>
              Further certify that the income of their family is barely enough to meet their everyday needs, thus considering him/her as one of the many indigent families of this barangay.
            </Typography>

            <Typography variant="body1" sx={{ mb: 3, fontFamily: 'inherit', textIndent: '40px', fontSize: '1.15rem' }}>
              This certification is being issued upon the request of the subject above name for <strong>{purpose ? purpose : '_________________'}</strong> and for whatever legal intent it may serve best.
            </Typography>

            <Typography variant="body1" sx={{ mb: 4, fontFamily: 'inherit', textIndent: '40px', fontSize: '1.15rem' }}>
              Made this <strong>{dayStr}</strong> day of <strong>{monthStr}</strong> {year} at Barangay Sto. Niño Hall, QC.
            </Typography>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
               <Typography sx={{ fontFamily: 'inherit' }}>Certified by:</Typography>
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
              <Box sx={{ textAlign: 'center', minWidth: '250px' }}>
                <Typography variant="body1" sx={{ fontWeight: 'bold', fontFamily: 'inherit', fontSize: '1.15rem' }}>
                  {officials.punong_barangay || '____________________'}
                </Typography>
                <Divider sx={{ borderColor: 'black', my: 0.5 }} />
                <Typography variant="body2" sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '1rem' }}>
                  Punong Barangay
                </Typography>
              </Box>
            </Box>
            
            {/* Server Verification Metadata */}
            <Box sx={{ mt: 2, fontSize: '0.68rem', lineHeight: 1.35 }}>
              <Typography sx={{ fontFamily: 'inherit', fontSize: '0.68rem' }}>
                <strong>Control / Reference No.:</strong> {controlNumber || 'Pending Server Issuance'}
              </Typography>
              <Typography sx={{ fontFamily: 'inherit', fontSize: '0.68rem' }}>
                <strong>Prepared / Issued By:</strong> {issuedBy || 'Authorized Barangay Staff'}
              </Typography>
            </Box>

            {/* Footer Notes */}
            <Box sx={{ mt: 'auto', pt: 2, pb: pageLayout.footerPadding, breakInside: 'avoid' }}>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', color: '#0088CC', fontSize: '0.65rem', mb: 1 }}>
                NOTE: NOT VALID WITHOUT BARANGAY SEAL
              </Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', color: '#0088CC', fontSize: '0.65rem', textAlign: 'right' }}>
                “Truly I tell you, whatever you did for one of the least of these brothers and sisters of mine, you did for me.” — Matthew 25:40
              </Typography>
            </Box>
            
          </Box>
        </Box>
        </Box>
      </Box>
    </Box>
  );
});

CertificateOfIndigency.displayName = 'CertificateOfIndigency';

export default CertificateOfIndigency;
