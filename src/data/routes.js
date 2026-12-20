// the three routes: their inks, stops and where each sits on the map
export const ROUTES = [
  {
    label: "Route#01",
    ink: "#352600",
    color: "#FFCF21",
    // the painted line and the clips that play when it is pointed at
    art: "/paths/route-01",
    offset: "translate(18%,15%) scale(0.60)",
    offsetTablet: "translate(12%, 20%) scale(0.70)",
    offsetMobile: "translate(6%, 45%) scale(1)",
    // pin is the site's dot on the route's original 977x648 artwork, as a
    // fraction of its width and height
    sites: [
      {
        id: "taxila-museum",
        icon: "/paths/location_icons/Taxila_Museum_Icon.png",
        name: "Taxila Museum",
        pin: [0.1902, 0.4704],
      },
      {
        id: "dharmarajika",
        icon: "/paths/location_icons/Dharmarajika_Icon.png",
        name: "Dharmarajika Stupa & Monastery",
        pin: [0.4831, 0.5381],
      },
      {
        id: "julian",
        icon: "/paths/location_icons/Jaulian_Icon.png",
        name: "Julian",
        pin: [0.5387, 0.5534],
      },
      {
        id: "bhamala-stupa",
        icon: "/paths/location_icons/Bhamala_Icon.png",
        name: "Bhamala Stupa",
        pin: [0.6759, 0.4652],
      },
      {
        id: "gurudwara-sri-panja-sahib",
        icon: "/paths/location_icons/Gurudwara_Icon.png",
        name: "Gurudwara Sri Panja Sahib",
        pin: [0.809, 0.4427],
      },
    ],
    glow:
      "radial-gradient(50% 50% at 50% 50%, rgba(57, 23, 1, 0.00) 0%, rgba(255, 236, 181, 0.10) 76.44%, rgba(255, 236, 181, 0.20) 87.02%, rgba(255, 214, 115, 0.30) 100%)",
  },
  {
    label: "Route#02",
    ink: "#350C00",
    color: "#FF7D37",
    // the painted line and the clips that play when it is pointed at
    art: "/paths/route-02",
    offset: "translate(-20%, 0%) scale(0.60)",
    offsetTablet: "translate(-14%, 6%) scale(0.70)",
    offsetMobile: "translate(-8%, 30%) scale(1)",
    sites: [
      {
        id: "hund-museum",
        icon: "/paths/location_icons/Hund_Museum_Icon.png",
        name: "Hund Museum",
        pin: [0.1911, 0.4854],
      },
      {
        id: "aziz-dheri",
        icon: "/paths/location_icons/Aziz_Dheri_Icon.png",
        name: "Aziz Dheri",
        pin: [0.2823, 0.5277],
      },
      {
        id: "peshawar-museum",
        icon: "/paths/location_icons/Peshawar_Museum_Icon.png",
        name: "Peshawar Museum",
        pin: [0.5242, 0.5534],
      },
      {
        id: "gor-ghatri",
        icon: "/paths/location_icons/Sethi_House_Icon.png",
        name: "Gor Ghatri, Heritage Trail, Sethi House",
        pin: [0.6016, 0.483],
      },
      {
        id: "khyber-pass",
        icon: "/paths/location_icons/KhyberPass_Icon.png",
        name: "Khyber Pass, Jamrud Fort",
        pin: [0.6948, 0.4351],
      },
      {
        id: "shapola-stupa",
        icon: "/paths/location_icons/Shapola_Stupa_Icon.png",
        name: "Shapola Stupa",
        pin: [0.8081, 0.5425],
      },
    ],
    glow:
      "radial-gradient(50% 50% at 50% 50%, rgba(57, 23, 1, 0.00) 0%, rgba(255, 210, 181, 0.10) 76.44%, rgba(255, 210, 181, 0.20) 87.02%, rgba(255, 170, 115, 0.30) 100%)",
  },
  {
    label: "Route#03",
    ink: "#350000",
    color: "#FF3E37",
    // the painted line and the clips that play when it is pointed at
    art: "/paths/route-03",
    offset: "translate(18%, -20%) scale(0.60)",
    offsetTablet: "translate(12%,-13%) scale(0.70)",
    offsetMobile: "translate(6%, 12%) scale(1)",
    sites: [
      {
        id: "takht-i-bahi",
        icon: "/paths/location_icons/Takht_I_Bahi_Icon.png",
        name: "Takht I bahi",
        pin: [0.2037, 0.5372],
      },
      {
        id: "ashoka-rock-edicts",
        icon: "/paths/location_icons/Ashoka_Rock_Edicts_Icon.png",
        name: "Ashoka Rock Edicts",
        pin: [0.3535, 0.6118],
      },
      {
        id: "jamal-ghari",
        icon: "/paths/location_icons/Jamal_Ghari__Icon.png",
        name: "Jamal Ghari",
        pin: [0.3977, 0.38],
      },
      {
        id: "baziri-barikot",
        icon: "/paths/location_icons/Bazira_Barkikot_Icon.png",
        name: "Barikot Swat",
        pin: [0.4221, 0.3086],
      },
      {
        id: "ghaznavi-mosque",
        icon: "/paths/location_icons/Sultan_Mahmud_Ghaznavi_Icon.png",
        name: "Swat Udegram mosque",
        pin: [0.5409, 0.6894],
      },
      {
        id: "saidu-stupa",
        icon: "/paths/location_icons/Saidu_Stupa_Icon.png",
        name: "Saidu Stupa",
        pin: [0.7014, 0.6698],
      },
      {
        id: "swat-museum",
        icon: "/paths/location_icons/Swat_Museum_Icon.png",
        name: "Swat Museum",
        pin: [0.7878, 0.5926],
      },
      {
        id: "amluk-dara-stupa",
        icon: "/paths/location_icons/Amlukdara_Stupa_Icon.png",
        name: "Amluk dara Stupa Swat",
        pin: [0.7895, 0.4526],
      },
    ],
    glow:
      "radial-gradient(50% 50% at 50% 50%, rgba(57, 23, 1, 0.00) 0%, rgba(255, 190, 181, 0.10) 76.44%, rgba(255, 190, 181, 0.20) 87.02%, rgba(255, 128, 115, 0.30) 100%)",
  },
];
