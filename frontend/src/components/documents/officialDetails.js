export const DEFAULT_OFFICIAL_DETAILS = {
  punong_barangay: [
    'Overall Chairman Standing Committee',
    'Katarungang Pambarangay',
    'Committee on Peace & Order, Public Welfare and Safety',
    'Committee on Anti-Drug Abuse Council',
  ],
  kagawad_1: ['Committee on Ways and Means', 'Committee on Appropriations & BCPC'],
  kagawad_2: ['Committee on Gender and Development', 'Committee on Ethics', 'Committee on Violence Against Women and Children'],
  kagawad_3: ['Committee on Environmental, Sanitation, Beautification, Parks and Playground'],
  kagawad_4: ['Committee on Livelihood'],
  kagawad_5: ['Committee on Education, Arts & Cultural Affairs and Tourisms'],
  kagawad_6: ['Committee on Health and Human Sanitation'],
  kagawad_7: [
    'Committee on Private/Public Transportation, Communications & Public Utilities',
    'Committee on Public Works and Infrastructure',
    'Co-Committee on Barangay Anti-Drug Abuse',
  ],
  sk_chairman: ['Committee on Education Sports & Youth Development'],
  secretary: [],
  treasurer: [],
};

export const officialDetailText = (officials, key) =>
  officials?.[`${key}_details`] ?? DEFAULT_OFFICIAL_DETAILS[key].join('\n');
