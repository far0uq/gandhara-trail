// the three routes: their inks, stops and where each sits on the map
export const ROUTES = [
  {
    label: "Route#01",
    ink: "#352600",
    color: "#FFCF21",
    // the painted line and the clips that play when it is pointed at
    art: "/paths/route-01",
    // how the artwork is turned so the route runs the way it really does
    turn: "rotate(10deg) scaleX(-1)",
    offset: "translate(17%, 23%) scale(0.60)",
    offsetTablet: "translate(12%, 31%) scale(0.70)",
    offsetMobile: "translate(6%, 54%) scale(1)",
    // pin is the site's dot on the route's 977x648 artwork once turned, as a
    // fraction of its width and height. The traces in legs.json are the same
    sites: [
      {
        id: "taxila-museum",
        icon: "/paths/location_icons/Taxila_Museum_Icon.png",
        name: "Taxila Museum",
        pin: [0.8085, 0.552],
      },
      {
        id: "dharmarajika",
        icon: "/paths/location_icons/Dharmarajika_Icon.png",
        name: "Dharmarajika Stupa & Monastery",
        pin: [0.5123, 0.542],
      },
      {
        id: "julian",
        icon: "/paths/location_icons/Jaulian_Icon.png",
        name: "Julian",
        pin: [0.4557, 0.5425],
      },
      {
        id: "bhamala-stupa",
        icon: "/paths/location_icons/Bhamala_Icon.png",
        name: "Bhamala Stupa",
        pin: [0.3308, 0.4197],
      },
      {
        id: "gurudwara-sri-panja-sahib",
        icon: "/paths/location_icons/Gurudwara_Icon.png",
        name: "Gurudwara Sri Panja Sahib",
        pin: [0.2023, 0.3627],
      },
    ],
    // the tour's vignette: the route's colour, muted until it sits on paper
    vignette: "#C49A62",
  },
  {
    label: "Route#02",
    ink: "#350C00",
    color: "#FF7D37",
    // the painted line and the clips that play when it is pointed at
    art: "/paths/route-02",
    // how the artwork is turned so the route runs the way it really does
    turn: "scaleX(-1)",
    offset: "translate(-21%, 10%) scale(0.60)",
    offsetTablet: "translate(-14%, 14%) scale(0.70)",
    offsetMobile: "translate(-8%, 35%) scale(1)",
    sites: [
      {
        id: "hund-museum",
        icon: "/paths/location_icons/Hund_Museum_Icon.png",
        name: "Hund Museum",
        pin: [0.8089, 0.4854],
      },
      {
        id: "aziz-dheri",
        icon: "/paths/location_icons/Aziz_Dheri_Icon.png",
        name: "Aziz Dheri",
        pin: [0.7177, 0.5277],
      },
      {
        id: "peshawar-museum",
        icon: "/paths/location_icons/Peshawar_Museum_Icon.png",
        name: "Peshawar Museum",
        pin: [0.4758, 0.5534],
      },
      {
        id: "gor-ghatri",
        icon: "/paths/location_icons/Sethi_House_Icon.png",
        name: "Gor Ghatri, Heritage Trail, Sethi House",
        pin: [0.3984, 0.483],
      },
      {
        id: "khyber-pass",
        icon: "/paths/location_icons/KhyberPass_Icon.png",
        name: "Khyber Pass, Jamrud Fort",
        pin: [0.3052, 0.4351],
      },
      {
        id: "shapola-stupa",
        icon: "/paths/location_icons/Shapola_Stupa_Icon.png",
        name: "Shapola Stupa",
        pin: [0.1919, 0.5425],
      },
    ],
    // the tour's vignette: the route's colour, muted until it sits on paper
    vignette: "#CF8C62",
  },
  {
    label: "Route#03",
    ink: "#350000",
    color: "#FF3E37",
    // the painted line and the clips that play when it is pointed at
    art: "/paths/route-03",
    // how the artwork is turned so the route runs the way it really does
    turn: "rotate(-24deg)",
    offset: "translate(10%, -18%) scale(0.60)",
    offsetTablet: "translate(9%, -6%) scale(0.70)",
    offsetMobile: "translate(5%, 16%) scale(1)",
    sites: [
      {
        id: "takht-i-bahi",
        icon: "/paths/location_icons/Takht_I_Bahi_Icon.png",
        name: "Takht I bahi",
        pin: [0.2394, 0.7157],
      },
      {
        id: "ashoka-rock-edicts",
        icon: "/paths/location_icons/Ashoka_Rock_Edicts_Icon.png",
        name: "Ashoka Rock Edicts",
        pin: [0.3963, 0.692],
      },
      {
        id: "jamal-ghari",
        icon: "/paths/location_icons/Jamal_Ghari__Icon.png",
        name: "Jamal Ghari",
        pin: [0.3742, 0.4531],
      },
      {
        id: "baziri-barikot",
        icon: "/paths/location_icons/Bazira_Barkikot_Icon.png",
        name: "Barikot Swat",
        pin: [0.3772, 0.3729],
      },
      {
        id: "ghaznavi-mosque",
        icon: "/paths/location_icons/Sultan_Mahmud_Ghaznavi_Icon.png",
        name: "Swat Udegram mosque",
        pin: [0.5885, 0.6479],
      },
      {
        id: "saidu-stupa",
        icon: "/paths/location_icons/Saidu_Stupa_Icon.png",
        name: "Saidu Stupa",
        pin: [0.7298, 0.5316],
      },
      {
        id: "swat-museum",
        icon: "/paths/location_icons/Swat_Museum_Icon.png",
        name: "Swat Museum",
        pin: [0.7879, 0.4081],
      },
      {
        id: "amluk-dara-stupa",
        icon: "/paths/location_icons/Amlukdara_Stupa_Icon.png",
        name: "Amluk dara Stupa Swat",
        pin: [0.7517, 0.2792],
      },
    ],
    // the tour's vignette: the route's colour, muted until it sits on paper
    vignette: "#CB7768",
  },
];
