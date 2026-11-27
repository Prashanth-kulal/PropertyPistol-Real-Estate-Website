// Lightweight site-wide static constants (tools, footer links, developers, shortcuts)
// Prevents bundling 34+ MB of project registries when components only need UI static labels

export const SEARCH_SHORTCUTS = [
  "Bandra West",
  "Powai",
  "Andheri East",
  "Worli",
  "Hinjewadi Pune",
  "Whitefield Bangalore",
  "Golf Course Road",
  "Thane West",
  "Ghansoli",
  "Cyber City Gurugram"
];

export const DEVELOPERS = [
  { id: "godrej", slug: "godrej-properties", name: "Godrej Properties", experience: "34 Years", projects: "140+ Projects", logo: "/images/developers/godrej-properties.jpg" },
  { id: "lnt", slug: "lt-realty", name: "L&T Realty", experience: "22 Years", projects: "85+ Projects", logo: "/images/developers/lt-realty.jpg" },
  { id: "lodha", slug: "lodha-group", name: "Lodha Group", experience: "44 Years", projects: "210+ Projects", logo: "/images/developers/lodha-group.png" },
  { id: "prestige", slug: "prestige-group", name: "Prestige Group", experience: "36 Years", projects: "250+ Projects", logo: "/images/developers/prestige-group.jpg" },
  { id: "tata", slug: "tata-housing", name: "Tata Housing", experience: "38 Years", projects: "95+ Projects", logo: "/images/developers/tata-housing.png" },
  { id: "hiranandani", slug: "hiranandani-group", name: "House of Hiranandani", experience: "40 Years", projects: "90+ Projects", logo: "/images/developers/hiranandani-group.jpg" },
  { id: "shapoorji", slug: "shapoorji-pallonji", name: "Shapoorji Pallonji", experience: "158 Years", projects: "120+ Projects", logo: "/images/developers/shapoorji-pallonji.jpg" },
  { id: "sobha", slug: "sobha-limited", name: "Sobha Limited", experience: "29 Years", projects: "160+ Projects", logo: "/images/developers/sobha-limited.jpg" },
  { id: "brigade", slug: "brigade-group", name: "Brigade Group", experience: "37 Years", projects: "180+ Projects", logo: "/images/developers/brigade-group.png" },
  { id: "runwal", slug: "runwal-group", name: "Runwal Group", experience: "46 Years", projects: "65+ Projects", logo: "/images/developers/runwal-group.jpg" },
  { id: "dlf", slug: "dlf-limited", name: "DLF Limited", experience: "75 Years", projects: "300+ Projects", logo: "/images/developers/dlf.svg" },
  { id: "oberoi", slug: "oberoi-realty", name: "Oberoi Realty", experience: "31 Years", projects: "70+ Projects", logo: "/images/developers/oberoi-realty.jpg" }
];

export const SHOTS_TOOLS = [
  {
    id: "advisory",
    title: "Property Advisory",
    description: "Expert guidance for smarter decisions",
    icon: "ShieldCheck",
    action: "property-advisory",
    href: "/property-advisory"
  },
  {
    id: "stamp-duty",
    title: "Stamp Duty Calculator",
    description: "Estimate stamp duty on your property deals",
    icon: "Calculator",
    action: "stamp-duty",
    href: "/stamp-duty-calculator"
  },
  {
    id: "converter",
    title: "Unit Converter",
    description: "Easily switch between sq. ft., sq. m., acres & more",
    icon: "ArrowLeftRight",
    action: "converter",
    href: "/unit-converter"
  },
  {
    id: "emi",
    title: "EMI Calculator",
    description: "Plan your monthly payments with ease",
    icon: "Banknote",
    action: "emi",
    href: "/emi-calculator"
  },
  {
    id: "investment",
    title: "Investment Calculator",
    description: "Estimate returns on your property",
    icon: "TrendingUp",
    action: "investment",
    href: "/investment-calculator"
  },
  {
    id: "rent-receipts",
    title: "Get Rent Receipts",
    description: "Generate your rent receipts online",
    icon: "FileText",
    action: "rent-receipts",
    href: "/rent-receipt-generator"
  }
];

export const FOOTER_LINKS = {
  services: [
    { label: "Builder Services", href: "/builder-service" },
    { label: "Broker Services", href: "/services/syndicate" },
    { label: "Radiate", href: "/services/radiate" },
    { label: "Loan Services", href: "/loan-service" },
    { label: "NRI Desk", href: "/services/nri-desk" }
  ],
  knowUs: [
    { label: "About Us", href: "/about-us" },
    { label: "Careers", href: "/careers" },
    { label: "Blog", href: "/blog" },
    { label: "Testimonials", href: "/testimonials" },
    { label: "FAQ", href: "/faq" },
    { label: "Sitemap", href: "/sitemap" }
  ],
  reachUs: [
    { label: "Offices", href: "/offices" },
    { label: "Toll Free +91 8080 190190", href: "tel:+918080190190" },
    { label: "support@propertypistol.com", href: "mailto:support@propertypistol.com" }
  ],
  legal: [
    { label: "Privacy Policy", href: "/privacy-policy" },
    { label: "User Agreement", href: "/user-agreement" },
    { label: "Disclaimer", href: "/disclaimer" }
  ]
};
