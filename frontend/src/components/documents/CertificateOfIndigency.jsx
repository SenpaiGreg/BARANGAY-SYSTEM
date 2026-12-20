import React, { forwardRef } from 'react';
import { Box, Typography, Divider } from '@mui/material';
import Logo1 from '../../logo/LOGO BARANGAY.png';
import Logo2 from '../../logo/LOGO - QC.png';

const CertificateOfIndigency = forwardRef(({ resident, purpose, paperSize = 'A4', controlNumber = '', issuedBy = '', issuedAt = null }, ref) => {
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
        <img src={Logo1} alt="Barangay Logo" style={{ width: '100px', height: '100px', objectFit: 'contain' }} />
        <Box sx={{ textAlign: 'center' }}>
          <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '1rem' }}>REPUBLIC OF THE PHILIPPINES</Typography>
          <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '1.2rem' }}>BARANGAY STO. NIÑO</Typography>
          <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.9rem' }}>AREA XXII, DISTRICT IV</Typography>
          <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.9rem' }}>50 San Isidro St., Quezon City</Typography>
          <Typography sx={{ fontFamily: 'inherit', fontSize: '0.8rem', mt: 0.5 }}>Tel. No. 8714-80-54</Typography>
        </Box>
        <img src={Logo2} alt="City Logo" style={{ width: '100px', height: '100px', objectFit: 'contain' }} />
      </Box>

      <Divider sx={{ mb: 4, borderColor: 'black', borderWidth: 2 }} />

      <Box sx={{ display: 'flex', gap: '20px' }}>
        {/* Left Sidebar - Barangay Officials */}
        <Box sx={{ width: '35%', borderRight: '2px solid black', pr: '15px' }}>
          <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', textAlign: 'center', mb: 2, fontSize: '0.95rem' }}>
            BARANGAY OFFICIALS
          </Typography>

          <Box sx={{ textAlign: 'center', mb: 1.5 }}>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.85rem' }}>HON. PAOLO E. CONCEPCION</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.75rem' }}>PUNONG BARANGAY</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Overall Chairman Standing Committee</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Katarungang Pambarangay</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Peace & Order, Public Welfare and Safety</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Anti-Drug Abuse Council</Typography>
          </Box>

          <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', textAlign: 'center', mb: 1, fontSize: '0.95rem' }}>
            BARANGAY KAGAWAD
          </Typography>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.8rem' }}>HON. JULIE M. ESTRELLADO</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Ways and Means</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Appropriations & BCPC</Typography>
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.8rem' }}>HON. LIEZL C. REYNA</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Gender and Development</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Ethics</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Violence Against Women and Children</Typography>
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.8rem' }}>HON. WILFREDO DG. CONCEPCION</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Environmental, Sanitation, Beautification, Parks and Playground</Typography>
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.8rem' }}>HON. ERNESTO E. ALCONCER</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Livelihood</Typography>
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.8rem' }}>HON. SHENNA R. GONZALVO-SAMSON</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Education, Arts & Cultural Affairs and Tourisms</Typography>
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.8rem' }}>HON. DR. PETER ANDREW S. DUMANIG</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Health and Human Sanitation</Typography>
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.8rem' }}>HON. ARIEL A. ELIQUEN</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Private/Public Transportation, Communications & Public Utilities</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Public Works and Infrastructure</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Co-Committee on Barangay Anti-Drug Abuse</Typography>
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.8rem' }}>CYRUS JETHRO G. AMARANTO</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.75rem' }}>SK CHAIRMAN</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '0.7rem', lineHeight: 1.2 }}>Committee on Education Sports & Youth Development</Typography>
          </Box>

          <Box sx={{ textAlign: 'center', mb: 1 }}>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.8rem' }}>CHRISTIE DANGANAN</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.75rem' }}>Secretary</Typography>
          </Box>

          <Box sx={{ textAlign: 'center' }}>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF', fontSize: '0.8rem' }}>MARISOL VILLANUEVA</Typography>
            <Typography sx={{ fontFamily: 'inherit', fontWeight: 'bold', fontSize: '0.75rem' }}>Treasurer</Typography>
          </Box>
        </Box>

        {/* Right Content - Certificate Body */}
        <Box sx={{ width: '65%', pl: '20px', pr: '10px' }}>
          <Typography variant="h5" sx={{ textAlign: 'center', fontWeight: 'bold', mb: 5, mt: 3, color: '#0088CC', fontFamily: 'inherit', letterSpacing: 1 }}>
            CERTIFICATE OF INDIGENCY
          </Typography>

          <Box sx={{ lineHeight: 1.8 }}>
            <Typography variant="body1" sx={{ mb: 3, fontFamily: 'inherit', fontWeight: 'bold', fontSize: '1.15rem' }}>
              TO WHOM IT MAY CONCERN:
            </Typography>
            
            <Typography variant="body1" sx={{ mb: 3, fontFamily: 'inherit', textIndent: '40px', fontSize: '1.15rem' }}>
              This is to endorse to your good office <strong>Mr/Ms. {getFullName()}</strong>, a bona fide resident of this barangay with residential address at {getAddress()}.
            </Typography>

            <Typography variant="body1" sx={{ mb: 3, fontFamily: 'inherit', textAlign: 'justify', textIndent: '40px', fontSize: '1.15rem' }}>
              Further certify that the income of their family is barely enough to meet their everyday needs, thus considering him/her as one of the many indigent families of this barangay.
            </Typography>

            <Typography variant="body1" sx={{ mb: 6, fontFamily: 'inherit', textIndent: '40px', fontSize: '1.15rem' }}>
              This certification is being issued upon the request of the subject above name for <strong>{purpose ? purpose : '_________________'}</strong> and for whatever legal intent it may serve best.
            </Typography>

            <Typography variant="body1" sx={{ mb: 8, fontFamily: 'inherit', textIndent: '40px', fontSize: '1.15rem' }}>
              Made this <strong>{dayStr}</strong> day of <strong>{monthStr}</strong> {year} at Barangay Sto. Niño Hall, QC.
            </Typography>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 3 }}>
               <Typography sx={{ fontFamily: 'inherit' }}>Certified by:</Typography>
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 4 }}>
              <Box sx={{ textAlign: 'center', minWidth: '250px' }}>
                <Typography variant="body1" sx={{ fontWeight: 'bold', fontFamily: 'inherit', fontSize: '1.15rem' }}>
                  Hon. PAOLO E. CONCEPCION
                </Typography>
                <Divider sx={{ borderColor: 'black', my: 0.5 }} />
                <Typography variant="body2" sx={{ fontFamily: 'inherit', fontStyle: 'italic', fontSize: '1rem' }}>
                  Punong Barangay
                </Typography>
              </Box>
            </Box>
            
            {/* Server Verification Metadata */}
            <Box sx={{ mt: 3, fontSize: '0.68rem', lineHeight: 1.35 }}>
              <Typography sx={{ fontFamily: 'inherit', fontSize: '0.68rem' }}>
                <strong>Control / Reference No.:</strong> {controlNumber || 'Pending Server Issuance'}
              </Typography>
              <Typography sx={{ fontFamily: 'inherit', fontSize: '0.68rem' }}>
                <strong>Prepared / Issued By:</strong> {issuedBy || 'Authorized Barangay Staff'}
              </Typography>
            </Box>

            {/* Footer Notes */}
            <Box sx={{ mt: 3 }}>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', color: '#0088CC', fontSize: '0.65rem', mb: 2 }}>
                NOTE: NOT VALID WITHOUT BARANGAY SEAL
              </Typography>
              <Typography sx={{ fontFamily: 'inherit', fontStyle: 'italic', color: '#0088CC', fontSize: '0.65rem', textAlign: 'right' }}>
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

CertificateOfIndigency.displayName = 'CertificateOfIndigency';

export default CertificateOfIndigency;
