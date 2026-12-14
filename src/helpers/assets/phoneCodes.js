// Lista única de códigos de país (ladas) para todos los inputs de teléfono de la app.
// Todos los países (ISO 3166 + su código de marcación). Arriba los más usados por
// I attend; luego los demás por nombre. Para agregar uno: country, iso, flag, code.
// Varios países comparten lada (+1 = EE. UU., Canadá y el Caribe; +7, +44, +39…):
// lo que se guarda es solo la lada, así que el selector enseña una opción por lada.
export const PHONE_CODES = [
    { country: "México", iso: 'MX', flag: '🇲🇽', code: '+52' },
    { country: "Estados Unidos", iso: 'US', flag: '🇺🇸', code: '+1' },
    { country: "Canadá", iso: 'CA', flag: '🇨🇦', code: '+1' },
    { country: "España", iso: 'ES', flag: '🇪🇸', code: '+34' },
    { country: "Colombia", iso: 'CO', flag: '🇨🇴', code: '+57' },
    { country: "Perú", iso: 'PE', flag: '🇵🇪', code: '+51' },
    { country: "Chile", iso: 'CL', flag: '🇨🇱', code: '+56' },
    { country: "Argentina", iso: 'AR', flag: '🇦🇷', code: '+54' },
    { country: "Guatemala", iso: 'GT', flag: '🇬🇹', code: '+502' },
    { country: "El Salvador", iso: 'SV', flag: '🇸🇻', code: '+503' },
    { country: "Honduras", iso: 'HN', flag: '🇭🇳', code: '+504' },
    { country: "Reino Unido", iso: 'GB', flag: '🇬🇧', code: '+44' },
    { country: "Francia", iso: 'FR', flag: '🇫🇷', code: '+33' },
    { country: "Brasil", iso: 'BR', flag: '🇧🇷', code: '+55' },
    { country: "Italia", iso: 'IT', flag: '🇮🇹', code: '+39' },
    // Los demás, por nombre.
    { country: "Afganistán", iso: 'AF', flag: '🇦🇫', code: '+93' },
    { country: "Albania", iso: 'AL', flag: '🇦🇱', code: '+355' },
    { country: "Alemania", iso: 'DE', flag: '🇩🇪', code: '+49' },
    { country: "Andorra", iso: 'AD', flag: '🇦🇩', code: '+376' },
    { country: "Angola", iso: 'AO', flag: '🇦🇴', code: '+244' },
    { country: "Anguila", iso: 'AI', flag: '🇦🇮', code: '+1' },
    { country: "Antigua y Barbuda", iso: 'AG', flag: '🇦🇬', code: '+1' },
    { country: "Arabia Saudita", iso: 'SA', flag: '🇸🇦', code: '+966' },
    { country: "Argelia", iso: 'DZ', flag: '🇩🇿', code: '+213' },
    { country: "Armenia", iso: 'AM', flag: '🇦🇲', code: '+374' },
    { country: "Aruba", iso: 'AW', flag: '🇦🇼', code: '+297' },
    { country: "Australia", iso: 'AU', flag: '🇦🇺', code: '+61' },
    { country: "Austria", iso: 'AT', flag: '🇦🇹', code: '+43' },
    { country: "Azerbaiyán", iso: 'AZ', flag: '🇦🇿', code: '+994' },
    { country: "Bahamas", iso: 'BS', flag: '🇧🇸', code: '+1' },
    { country: "Bangladés", iso: 'BD', flag: '🇧🇩', code: '+880' },
    { country: "Barbados", iso: 'BB', flag: '🇧🇧', code: '+1' },
    { country: "Baréin", iso: 'BH', flag: '🇧🇭', code: '+973' },
    { country: "Bélgica", iso: 'BE', flag: '🇧🇪', code: '+32' },
    { country: "Belice", iso: 'BZ', flag: '🇧🇿', code: '+501' },
    { country: "Benín", iso: 'BJ', flag: '🇧🇯', code: '+229' },
    { country: "Bermudas", iso: 'BM', flag: '🇧🇲', code: '+1' },
    { country: "Bielorrusia", iso: 'BY', flag: '🇧🇾', code: '+375' },
    { country: "Bolivia", iso: 'BO', flag: '🇧🇴', code: '+591' },
    { country: "Bosnia y Herzegovina", iso: 'BA', flag: '🇧🇦', code: '+387' },
    { country: "Botsuana", iso: 'BW', flag: '🇧🇼', code: '+267' },
    { country: "Brunéi", iso: 'BN', flag: '🇧🇳', code: '+673' },
    { country: "Bulgaria", iso: 'BG', flag: '🇧🇬', code: '+359' },
    { country: "Burkina Faso", iso: 'BF', flag: '🇧🇫', code: '+226' },
    { country: "Burundi", iso: 'BI', flag: '🇧🇮', code: '+257' },
    { country: "Bután", iso: 'BT', flag: '🇧🇹', code: '+975' },
    { country: "Cabo Verde", iso: 'CV', flag: '🇨🇻', code: '+238' },
    { country: "Camboya", iso: 'KH', flag: '🇰🇭', code: '+855' },
    { country: "Camerún", iso: 'CM', flag: '🇨🇲', code: '+237' },
    { country: "Caribe neerlandés", iso: 'BQ', flag: '🇧🇶', code: '+599' },
    { country: "Catar", iso: 'QA', flag: '🇶🇦', code: '+974' },
    { country: "Chad", iso: 'TD', flag: '🇹🇩', code: '+235' },
    { country: "Chequia", iso: 'CZ', flag: '🇨🇿', code: '+420' },
    { country: "China", iso: 'CN', flag: '🇨🇳', code: '+86' },
    { country: "Chipre", iso: 'CY', flag: '🇨🇾', code: '+357' },
    { country: "Ciudad del Vaticano", iso: 'VA', flag: '🇻🇦', code: '+39' },
    { country: "Comoras", iso: 'KM', flag: '🇰🇲', code: '+269' },
    { country: "Corea del Norte", iso: 'KP', flag: '🇰🇵', code: '+850' },
    { country: "Corea del Sur", iso: 'KR', flag: '🇰🇷', code: '+82' },
    { country: "Costa Rica", iso: 'CR', flag: '🇨🇷', code: '+506' },
    { country: "Côte d’Ivoire", iso: 'CI', flag: '🇨🇮', code: '+225' },
    { country: "Croacia", iso: 'HR', flag: '🇭🇷', code: '+385' },
    { country: "Cuba", iso: 'CU', flag: '🇨🇺', code: '+53' },
    { country: "Curazao", iso: 'CW', flag: '🇨🇼', code: '+599' },
    { country: "Dinamarca", iso: 'DK', flag: '🇩🇰', code: '+45' },
    { country: "Dominica", iso: 'DM', flag: '🇩🇲', code: '+1' },
    { country: "Ecuador", iso: 'EC', flag: '🇪🇨', code: '+593' },
    { country: "Egipto", iso: 'EG', flag: '🇪🇬', code: '+20' },
    { country: "Emiratos Árabes Unidos", iso: 'AE', flag: '🇦🇪', code: '+971' },
    { country: "Eritrea", iso: 'ER', flag: '🇪🇷', code: '+291' },
    { country: "Eslovaquia", iso: 'SK', flag: '🇸🇰', code: '+421' },
    { country: "Eslovenia", iso: 'SI', flag: '🇸🇮', code: '+386' },
    { country: "Estonia", iso: 'EE', flag: '🇪🇪', code: '+372' },
    { country: "Eswatini", iso: 'SZ', flag: '🇸🇿', code: '+268' },
    { country: "Etiopía", iso: 'ET', flag: '🇪🇹', code: '+251' },
    { country: "Filipinas", iso: 'PH', flag: '🇵🇭', code: '+63' },
    { country: "Finlandia", iso: 'FI', flag: '🇫🇮', code: '+358' },
    { country: "Fiyi", iso: 'FJ', flag: '🇫🇯', code: '+679' },
    { country: "Gabón", iso: 'GA', flag: '🇬🇦', code: '+241' },
    { country: "Gambia", iso: 'GM', flag: '🇬🇲', code: '+220' },
    { country: "Georgia", iso: 'GE', flag: '🇬🇪', code: '+995' },
    { country: "Ghana", iso: 'GH', flag: '🇬🇭', code: '+233' },
    { country: "Gibraltar", iso: 'GI', flag: '🇬🇮', code: '+350' },
    { country: "Granada", iso: 'GD', flag: '🇬🇩', code: '+1' },
    { country: "Grecia", iso: 'GR', flag: '🇬🇷', code: '+30' },
    { country: "Groenlandia", iso: 'GL', flag: '🇬🇱', code: '+299' },
    { country: "Guadalupe", iso: 'GP', flag: '🇬🇵', code: '+590' },
    { country: "Guam", iso: 'GU', flag: '🇬🇺', code: '+1' },
    { country: "Guayana Francesa", iso: 'GF', flag: '🇬🇫', code: '+594' },
    { country: "Guernsey", iso: 'GG', flag: '🇬🇬', code: '+44' },
    { country: "Guinea", iso: 'GN', flag: '🇬🇳', code: '+224' },
    { country: "Guinea Ecuatorial", iso: 'GQ', flag: '🇬🇶', code: '+240' },
    { country: "Guinea-Bisáu", iso: 'GW', flag: '🇬🇼', code: '+245' },
    { country: "Guyana", iso: 'GY', flag: '🇬🇾', code: '+592' },
    { country: "Haití", iso: 'HT', flag: '🇭🇹', code: '+509' },
    { country: "Hungría", iso: 'HU', flag: '🇭🇺', code: '+36' },
    { country: "India", iso: 'IN', flag: '🇮🇳', code: '+91' },
    { country: "Indonesia", iso: 'ID', flag: '🇮🇩', code: '+62' },
    { country: "Irak", iso: 'IQ', flag: '🇮🇶', code: '+964' },
    { country: "Irán", iso: 'IR', flag: '🇮🇷', code: '+98' },
    { country: "Irlanda", iso: 'IE', flag: '🇮🇪', code: '+353' },
    { country: "Isla de Man", iso: 'IM', flag: '🇮🇲', code: '+44' },
    { country: "Islandia", iso: 'IS', flag: '🇮🇸', code: '+354' },
    { country: "Islas Åland", iso: 'AX', flag: '🇦🇽', code: '+358' },
    { country: "Islas Caimán", iso: 'KY', flag: '🇰🇾', code: '+1' },
    { country: "Islas Cook", iso: 'CK', flag: '🇨🇰', code: '+682' },
    { country: "Islas Feroe", iso: 'FO', flag: '🇫🇴', code: '+298' },
    { country: "Islas Malvinas", iso: 'FK', flag: '🇫🇰', code: '+500' },
    { country: "Islas Marianas del Norte", iso: 'MP', flag: '🇲🇵', code: '+1' },
    { country: "Islas Marshall", iso: 'MH', flag: '🇲🇭', code: '+692' },
    { country: "Islas Salomón", iso: 'SB', flag: '🇸🇧', code: '+677' },
    { country: "Islas Turcas y Caicos", iso: 'TC', flag: '🇹🇨', code: '+1' },
    { country: "Islas Vírgenes Británicas", iso: 'VG', flag: '🇻🇬', code: '+1' },
    { country: "Islas Vírgenes de EE. UU.", iso: 'VI', flag: '🇻🇮', code: '+1' },
    { country: "Israel", iso: 'IL', flag: '🇮🇱', code: '+972' },
    { country: "Jamaica", iso: 'JM', flag: '🇯🇲', code: '+1' },
    { country: "Japón", iso: 'JP', flag: '🇯🇵', code: '+81' },
    { country: "Jersey", iso: 'JE', flag: '🇯🇪', code: '+44' },
    { country: "Jordania", iso: 'JO', flag: '🇯🇴', code: '+962' },
    { country: "Kazajistán", iso: 'KZ', flag: '🇰🇿', code: '+7' },
    { country: "Kenia", iso: 'KE', flag: '🇰🇪', code: '+254' },
    { country: "Kirguistán", iso: 'KG', flag: '🇰🇬', code: '+996' },
    { country: "Kiribati", iso: 'KI', flag: '🇰🇮', code: '+686' },
    { country: "Kosovo", iso: 'XK', flag: '🇽🇰', code: '+383' },
    { country: "Kuwait", iso: 'KW', flag: '🇰🇼', code: '+965' },
    { country: "Laos", iso: 'LA', flag: '🇱🇦', code: '+856' },
    { country: "Lesoto", iso: 'LS', flag: '🇱🇸', code: '+266' },
    { country: "Letonia", iso: 'LV', flag: '🇱🇻', code: '+371' },
    { country: "Líbano", iso: 'LB', flag: '🇱🇧', code: '+961' },
    { country: "Liberia", iso: 'LR', flag: '🇱🇷', code: '+231' },
    { country: "Libia", iso: 'LY', flag: '🇱🇾', code: '+218' },
    { country: "Liechtenstein", iso: 'LI', flag: '🇱🇮', code: '+423' },
    { country: "Lituania", iso: 'LT', flag: '🇱🇹', code: '+370' },
    { country: "Luxemburgo", iso: 'LU', flag: '🇱🇺', code: '+352' },
    { country: "Macedonia del Norte", iso: 'MK', flag: '🇲🇰', code: '+389' },
    { country: "Madagascar", iso: 'MG', flag: '🇲🇬', code: '+261' },
    { country: "Malasia", iso: 'MY', flag: '🇲🇾', code: '+60' },
    { country: "Malaui", iso: 'MW', flag: '🇲🇼', code: '+265' },
    { country: "Maldivas", iso: 'MV', flag: '🇲🇻', code: '+960' },
    { country: "Mali", iso: 'ML', flag: '🇲🇱', code: '+223' },
    { country: "Malta", iso: 'MT', flag: '🇲🇹', code: '+356' },
    { country: "Marruecos", iso: 'MA', flag: '🇲🇦', code: '+212' },
    { country: "Martinica", iso: 'MQ', flag: '🇲🇶', code: '+596' },
    { country: "Mauricio", iso: 'MU', flag: '🇲🇺', code: '+230' },
    { country: "Mauritania", iso: 'MR', flag: '🇲🇷', code: '+222' },
    { country: "Mayotte", iso: 'YT', flag: '🇾🇹', code: '+262' },
    { country: "Micronesia", iso: 'FM', flag: '🇫🇲', code: '+691' },
    { country: "Moldavia", iso: 'MD', flag: '🇲🇩', code: '+373' },
    { country: "Mónaco", iso: 'MC', flag: '🇲🇨', code: '+377' },
    { country: "Mongolia", iso: 'MN', flag: '🇲🇳', code: '+976' },
    { country: "Montenegro", iso: 'ME', flag: '🇲🇪', code: '+382' },
    { country: "Montserrat", iso: 'MS', flag: '🇲🇸', code: '+1' },
    { country: "Mozambique", iso: 'MZ', flag: '🇲🇿', code: '+258' },
    { country: "Myanmar (Birmania)", iso: 'MM', flag: '🇲🇲', code: '+95' },
    { country: "Namibia", iso: 'NA', flag: '🇳🇦', code: '+264' },
    { country: "Nauru", iso: 'NR', flag: '🇳🇷', code: '+674' },
    { country: "Nepal", iso: 'NP', flag: '🇳🇵', code: '+977' },
    { country: "Nicaragua", iso: 'NI', flag: '🇳🇮', code: '+505' },
    { country: "Níger", iso: 'NE', flag: '🇳🇪', code: '+227' },
    { country: "Nigeria", iso: 'NG', flag: '🇳🇬', code: '+234' },
    { country: "Niue", iso: 'NU', flag: '🇳🇺', code: '+683' },
    { country: "Noruega", iso: 'NO', flag: '🇳🇴', code: '+47' },
    { country: "Nueva Caledonia", iso: 'NC', flag: '🇳🇨', code: '+687' },
    { country: "Nueva Zelanda", iso: 'NZ', flag: '🇳🇿', code: '+64' },
    { country: "Omán", iso: 'OM', flag: '🇴🇲', code: '+968' },
    { country: "Países Bajos", iso: 'NL', flag: '🇳🇱', code: '+31' },
    { country: "Pakistán", iso: 'PK', flag: '🇵🇰', code: '+92' },
    { country: "Palaos", iso: 'PW', flag: '🇵🇼', code: '+680' },
    { country: "Panamá", iso: 'PA', flag: '🇵🇦', code: '+507' },
    { country: "Papúa Nueva Guinea", iso: 'PG', flag: '🇵🇬', code: '+675' },
    { country: "Paraguay", iso: 'PY', flag: '🇵🇾', code: '+595' },
    { country: "Polinesia Francesa", iso: 'PF', flag: '🇵🇫', code: '+689' },
    { country: "Polonia", iso: 'PL', flag: '🇵🇱', code: '+48' },
    { country: "Portugal", iso: 'PT', flag: '🇵🇹', code: '+351' },
    { country: "Puerto Rico", iso: 'PR', flag: '🇵🇷', code: '+1' },
    { country: "RAE de Hong Kong (China)", iso: 'HK', flag: '🇭🇰', code: '+852' },
    { country: "RAE de Macao (China)", iso: 'MO', flag: '🇲🇴', code: '+853' },
    { country: "República Centroafricana", iso: 'CF', flag: '🇨🇫', code: '+236' },
    { country: "República del Congo", iso: 'CG', flag: '🇨🇬', code: '+242' },
    { country: "República Democrática del Congo", iso: 'CD', flag: '🇨🇩', code: '+243' },
    { country: "República Dominicana", iso: 'DO', flag: '🇩🇴', code: '+1' },
    { country: "Reunión", iso: 'RE', flag: '🇷🇪', code: '+262' },
    { country: "Ruanda", iso: 'RW', flag: '🇷🇼', code: '+250' },
    { country: "Rumania", iso: 'RO', flag: '🇷🇴', code: '+40' },
    { country: "Rusia", iso: 'RU', flag: '🇷🇺', code: '+7' },
    { country: "Samoa", iso: 'WS', flag: '🇼🇸', code: '+685' },
    { country: "Samoa Americana", iso: 'AS', flag: '🇦🇸', code: '+1' },
    { country: "San Cristóbal y Nieves", iso: 'KN', flag: '🇰🇳', code: '+1' },
    { country: "San Marino", iso: 'SM', flag: '🇸🇲', code: '+378' },
    { country: "San Pedro y Miquelón", iso: 'PM', flag: '🇵🇲', code: '+508' },
    { country: "San Vicente y las Granadinas", iso: 'VC', flag: '🇻🇨', code: '+1' },
    { country: "Santa Lucía", iso: 'LC', flag: '🇱🇨', code: '+1' },
    { country: "Santo Tomé y Príncipe", iso: 'ST', flag: '🇸🇹', code: '+239' },
    { country: "Senegal", iso: 'SN', flag: '🇸🇳', code: '+221' },
    { country: "Serbia", iso: 'RS', flag: '🇷🇸', code: '+381' },
    { country: "Seychelles", iso: 'SC', flag: '🇸🇨', code: '+248' },
    { country: "Sierra Leona", iso: 'SL', flag: '🇸🇱', code: '+232' },
    { country: "Singapur", iso: 'SG', flag: '🇸🇬', code: '+65' },
    { country: "Sint Maarten", iso: 'SX', flag: '🇸🇽', code: '+1' },
    { country: "Siria", iso: 'SY', flag: '🇸🇾', code: '+963' },
    { country: "Somalia", iso: 'SO', flag: '🇸🇴', code: '+252' },
    { country: "Sri Lanka", iso: 'LK', flag: '🇱🇰', code: '+94' },
    { country: "Sudáfrica", iso: 'ZA', flag: '🇿🇦', code: '+27' },
    { country: "Sudán", iso: 'SD', flag: '🇸🇩', code: '+249' },
    { country: "Sudán del Sur", iso: 'SS', flag: '🇸🇸', code: '+211' },
    { country: "Suecia", iso: 'SE', flag: '🇸🇪', code: '+46' },
    { country: "Suiza", iso: 'CH', flag: '🇨🇭', code: '+41' },
    { country: "Surinam", iso: 'SR', flag: '🇸🇷', code: '+597' },
    { country: "Tailandia", iso: 'TH', flag: '🇹🇭', code: '+66' },
    { country: "Taiwán", iso: 'TW', flag: '🇹🇼', code: '+886' },
    { country: "Tanzania", iso: 'TZ', flag: '🇹🇿', code: '+255' },
    { country: "Tayikistán", iso: 'TJ', flag: '🇹🇯', code: '+992' },
    { country: "Territorios Palestinos", iso: 'PS', flag: '🇵🇸', code: '+970' },
    { country: "Timor Oriental", iso: 'TL', flag: '🇹🇱', code: '+670' },
    { country: "Togo", iso: 'TG', flag: '🇹🇬', code: '+228' },
    { country: "Tonga", iso: 'TO', flag: '🇹🇴', code: '+676' },
    { country: "Trinidad y Tobago", iso: 'TT', flag: '🇹🇹', code: '+1' },
    { country: "Túnez", iso: 'TN', flag: '🇹🇳', code: '+216' },
    { country: "Turkmenistán", iso: 'TM', flag: '🇹🇲', code: '+993' },
    { country: "Turquía", iso: 'TR', flag: '🇹🇷', code: '+90' },
    { country: "Tuvalu", iso: 'TV', flag: '🇹🇻', code: '+688' },
    { country: "Ucrania", iso: 'UA', flag: '🇺🇦', code: '+380' },
    { country: "Uganda", iso: 'UG', flag: '🇺🇬', code: '+256' },
    { country: "Uruguay", iso: 'UY', flag: '🇺🇾', code: '+598' },
    { country: "Uzbekistán", iso: 'UZ', flag: '🇺🇿', code: '+998' },
    { country: "Vanuatu", iso: 'VU', flag: '🇻🇺', code: '+678' },
    { country: "Venezuela", iso: 'VE', flag: '🇻🇪', code: '+58' },
    { country: "Vietnam", iso: 'VN', flag: '🇻🇳', code: '+84' },
    { country: "Wallis y Futuna", iso: 'WF', flag: '🇼🇫', code: '+681' },
    { country: "Yemen", iso: 'YE', flag: '🇾🇪', code: '+967' },
    { country: "Yibuti", iso: 'DJ', flag: '🇩🇯', code: '+253' },
    { country: "Zambia", iso: 'ZM', flag: '🇿🇲', code: '+260' },
    { country: "Zimbabue", iso: 'ZW', flag: '🇿🇼', code: '+263' },
]

const sinAcentos = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Shape { value, label } listo para el prop `options` de un Select de Ant Design:
// una opción por lada (la bandera del primer país), con `paises` para el menú y
// `buscar` para filtrar por país, ISO o número (ver filtrarLada).
export const PHONE_CODE_OPTIONS = (() => {
    const porLada = new Map()
    PHONE_CODES.forEach((p) => {
        const o = porLada.get(p.code)
        if (o) o.paises.push(p.country)
        else porLada.set(p.code, { value: p.code, label: `${p.flag} ${p.code}`, flag: p.flag, paises: [p.country], isos: [p.iso] })
        if (o) o.isos.push(p.iso)
    })
    return [...porLada.values()].map((o) => ({
        ...o,
        pais: o.paises.length > 2 ? `${o.paises.slice(0, 2).join(', ')} y ${o.paises.length - 2} más` : o.paises.join(' y '),
        buscar: sinAcentos(`${o.value} ${o.value.slice(1)} ${o.paises.join(' ')} ${o.isos.join(' ')}`),
    }))
})()

// Props para un Select de lada: búsqueda por país o número y, en el menú, el
// nombre del país junto a la lada (cerrado solo enseña bandera + lada).
export const filtrarLada = (texto, opcion) => (opcion?.buscar ?? '').includes(sinAcentos(texto).trim())
export const PROPS_SELECT_LADA = {
    options: PHONE_CODE_OPTIONS,
    showSearch: { filterOption: filtrarLada },
    optionRender: (o) => `${o.data.flag} ${o.data.value} · ${o.data.pais}`,
}

// Ladas de 10 dígitos exactos (México y el plan norteamericano). Para las
// demás, el número nacional mide de 4 a 15 − dígitos de la lada (E.164).
const DIEZ = new Set(['+52', '+1'])
export const largoDeNumero = (code) => {
    const c = String(code ?? '+52')
    if (DIEZ.has(c)) return { min: 10, max: 10 }
    return { min: 4, max: Math.max(4, 15 - c.replace(/\D/g, '').length) }
}

// Ladas conocidas, de la más larga a la más corta, para separar lada y número.
const LADAS_LARGAS = [...new Set(PHONE_CODES.map((p) => p.code))].sort((a, b) => b.length - a.length)

export const splitPhoneNumber = (fullNumber = '') => {
    const cleanNumber = String(fullNumber).replace(/\s+/g, '')
    // México y +1 (y lo que no traiga una lada conocida): los últimos 10
    // dígitos son el número, como siempre (así +521… sigue igual).
    const lada = cleanNumber.startsWith('+') && LADAS_LARGAS.find((l) => cleanNumber.startsWith(l))
    if (!lada || DIEZ.has(lada)) {
        const number = cleanNumber.slice(-10)
        const code = cleanNumber.replace(number, '')
        return { code, number }
    }
    return { code: lada, number: cleanNumber.slice(lada.length) }
}

export const buildPhoneNumberSafe = (code, number) => {
    const cleanCode = (code ?? '').replace(/[^\d+]/g, '')
    const cleanNumber = (number ?? '').replace(/\D/g, '')
    if (!cleanCode || !cleanNumber) return ''
    return `${cleanCode}${cleanNumber}`
}

// Dado el código de lada pegado al número tal cual (ej. al importar de Excel),
// busca la entrada correspondiente en PHONE_CODES.
export const findPhoneCodeByDigits = (ladaDigits) =>
    PHONE_CODES.find((pc) => pc.code.replace('+', '') === ladaDigits) ?? null
