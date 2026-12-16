/**
 * Source lists for fake Pakistani test data. Names are common given names and
 * family names; places are well-known cities and neighbourhoods. Combinations
 * are random, so any resemblance to a real person or business is coincidental.
 */

export const MALE_FIRST_NAMES = Object.freeze([
  'Muhammad', 'Ahmed', 'Ali', 'Hassan', 'Hussain', 'Usman', 'Bilal', 'Hamza', 'Umar', 'Zain',
  'Faisal', 'Imran', 'Kamran', 'Asad', 'Saad', 'Danish', 'Fahad', 'Junaid', 'Waqas', 'Adnan',
  'Shahzad', 'Tariq', 'Noman', 'Rizwan', 'Salman', 'Haris', 'Talha', 'Arslan', 'Owais', 'Shoaib',
  'Yasir', 'Zeeshan', 'Abdullah', 'Ibrahim', 'Irfan', 'Naveed', 'Sohail', 'Farhan', 'Khurram', 'Babar',
]);

export const FEMALE_FIRST_NAMES = Object.freeze([
  'Ayesha', 'Fatima', 'Zainab', 'Maryam', 'Hira', 'Sana', 'Amna', 'Iqra', 'Mahnoor', 'Areeba',
  'Sara', 'Rabia', 'Nida', 'Saima', 'Bushra', 'Kiran', 'Sadia', 'Mehwish', 'Hina', 'Anam',
  'Laiba', 'Aiman', 'Noor', 'Khadija', 'Sidra', 'Rida', 'Alina', 'Zara', 'Javeria', 'Uzma',
  'Asma', 'Farah', 'Komal', 'Samina', 'Tayyaba', 'Aqsa', 'Huma', 'Nimra', 'Mahira', 'Sobia',
]);

export const LAST_NAMES = Object.freeze([
  'Khan', 'Ahmed', 'Ali', 'Malik', 'Sheikh', 'Qureshi', 'Siddiqui', 'Chaudhry', 'Butt', 'Raza',
  'Hussain', 'Iqbal', 'Shah', 'Mirza', 'Abbasi', 'Baig', 'Javed', 'Rana', 'Awan', 'Bhatti',
  'Hashmi', 'Ansari', 'Zaidi', 'Rizvi', 'Memon', 'Soomro', 'Baloch', 'Khattak', 'Afridi', 'Yousafzai',
  'Jamali', 'Mughal', 'Gill', 'Cheema', 'Warraich', 'Niazi', 'Durrani', 'Kazmi', 'Farooqui', 'Lodhi',
]);

/**
 * Provinces and territories. `cnicCode` is the first digit NADRA uses for the
 * region in CNIC numbers. `aliases` help match <select> options such as "KPK".
 */
export const PROVINCES = Object.freeze({
  KP: { name: 'Khyber Pakhtunkhwa', cnicCode: 1, aliases: ['khyber pakhtunkhwa', 'kpk', 'kp', 'khyber', 'nwfp'] },
  PB: { name: 'Punjab', cnicCode: 3, aliases: ['punjab', 'pb', 'pj'] },
  SD: { name: 'Sindh', cnicCode: 4, aliases: ['sindh', 'sind', 'sd'] },
  BA: { name: 'Balochistan', cnicCode: 5, aliases: ['balochistan', 'baluchistan', 'ba', 'bl'] },
  IS: { name: 'Islamabad Capital Territory', cnicCode: 6, aliases: ['islamabad capital territory', 'islamabad', 'ict', 'federal capital'] },
  GB: { name: 'Gilgit-Baltistan', cnicCode: 7, aliases: ['gilgit baltistan', 'gilgit-baltistan', 'gb'] },
});

/**
 * Well-known cities with their province, a few postal codes in use in the city
 * and some familiar neighbourhoods.
 */
export const CITIES = Object.freeze([
  { name: 'Karachi', province: 'SD', postalCodes: ['74000', '74200', '74400', '74700', '75290', '75300', '75400', '75500', '75600'],
    areas: ['Gulshan-e-Iqbal', 'Clifton', 'DHA Phase 6', 'North Nazimabad', 'PECHS', 'Gulistan-e-Jauhar', 'Bahadurabad', 'Federal B Area'] },
  { name: 'Hyderabad', province: 'SD', postalCodes: ['71000', '71500', '71800'],
    areas: ['Latifabad Unit 6', 'Qasimabad', 'Hirabad', 'Citizen Colony'] },
  { name: 'Sukkur', province: 'SD', postalCodes: ['65200'],
    areas: ['Military Road', 'Barrage Colony', 'New Sukkur'] },
  { name: 'Lahore', province: 'PB', postalCodes: ['54000', '54570', '54660', '54700', '54782', '54792', '54810'],
    areas: ['Gulberg III', 'DHA Phase 5', 'Model Town', 'Johar Town', 'Bahria Town', 'Allama Iqbal Town', 'Faisal Town', 'Garden Town'] },
  { name: 'Faisalabad', province: 'PB', postalCodes: ['38000', '38040', '38090'],
    areas: ['Peoples Colony', 'Madina Town', 'D Ground', 'Gulberg'] },
  { name: 'Rawalpindi', province: 'PB', postalCodes: ['46000', '46300', '46600'],
    areas: ['Satellite Town', 'Bahria Town Phase 7', 'Saddar', 'Chaklala Scheme 3', 'Westridge'] },
  { name: 'Multan', province: 'PB', postalCodes: ['60000', '60700', '60800'],
    areas: ['Gulgasht Colony', 'Shah Rukn-e-Alam Colony', 'Cantt', 'Bosan Road'] },
  { name: 'Gujranwala', province: 'PB', postalCodes: ['52250'],
    areas: ['Satellite Town', 'Model Town', 'Peoples Colony'] },
  { name: 'Sialkot', province: 'PB', postalCodes: ['51310'],
    areas: ['Cantt', 'Model Town', 'Paris Road'] },
  { name: 'Bahawalpur', province: 'PB', postalCodes: ['63100'],
    areas: ['Model Town A', 'Satellite Town', 'Cantt'] },
  { name: 'Islamabad', province: 'IS', postalCodes: ['44000', '44090', '44220'],
    areas: ['F-7/2', 'F-10/3', 'G-9/4', 'G-11/1', 'I-8/3', 'E-11/2', 'Bahria Enclave', 'DHA Phase 2'] },
  { name: 'Peshawar', province: 'KP', postalCodes: ['25000', '25100', '25120'],
    areas: ['Hayatabad Phase 3', 'University Town', 'Gulbahar', 'Saddar'] },
  { name: 'Abbottabad', province: 'KP', postalCodes: ['22010', '22020'],
    areas: ['Jinnahabad', 'Supply Bazaar', 'Mandian'] },
  { name: 'Mardan', province: 'KP', postalCodes: ['23200'],
    areas: ['Sheikh Maltoon Town', 'Bank Road'] },
  { name: 'Quetta', province: 'BA', postalCodes: ['87300', '87500'],
    areas: ['Jinnah Town', 'Samungli Road', 'Satellite Town', 'Cantt'] },
  { name: 'Gwadar', province: 'BA', postalCodes: ['91200'],
    areas: ['New Town', 'Sangar Housing Scheme'] },
  { name: 'Gilgit', province: 'GB', postalCodes: ['15100'],
    areas: ['Jutial', 'Konodas', 'Zulfiqarabad'] },
  { name: 'Skardu', province: 'GB', postalCodes: ['16100'],
    areas: ['Satellite Town', 'Hussainabad'] },
]);

/**
 * Mobile network prefixes (03XX). Ranges are inclusive and all fall in 300-349.
 */
export const MOBILE_NETWORKS = Object.freeze([
  { name: 'Jazz', ranges: [[300, 309], [320, 325]] },
  { name: 'Zong', ranges: [[310, 318]] },
  { name: 'Ufone', ranges: [[330, 337]] },
  { name: 'Telenor', ranges: [[340, 347]] },
]);

export const COMPANY_PREFIXES = Object.freeze([
  'Indus', 'Ravi', 'Margalla', 'Karakoram', 'Thar', 'Chenab', 'Mehran', 'Khyber', 'Bolan', 'Hunza',
  'Saffron', 'Green Valley', 'Al-Noor', 'Shalimar', 'Faran', 'Jhelum', 'Kohinoor', 'Nishat Bagh', 'Sindhu', 'Pamir',
]);

export const COMPANY_SECTORS = Object.freeze([
  'Digital', 'Technologies', 'Traders', 'Textiles', 'Logistics', 'Foods', 'Pharma', 'Builders',
  'Software', 'Agro', 'Solar', 'Consulting', 'Motors', 'Packaging', 'Marketing',
]);

export const COMPANY_SUFFIXES = Object.freeze([
  '(Pvt.) Ltd.', '(Pvt.) Ltd.', 'Pvt Ltd', 'Enterprises', 'Associates', 'Corporation', '& Co.',
]);

/** Domains reserved for documentation and testing (RFC 2606) plus example.pk. */
export const EMAIL_DOMAINS = Object.freeze(['example.com', 'example.pk']);

/**
 * Fake bank code used in generated IBANs. Real Pakistani IBANs carry a
 * 4-letter bank code here; "TEST" makes generated values obviously fake while
 * keeping them format-valid with correct check digits.
 */
export const FAKE_BANK_CODE = 'TEST';
