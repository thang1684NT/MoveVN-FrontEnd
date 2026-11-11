import type { BlogPost } from "./blogPosts";

const imageUrl = (id: string, width = 1400) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=85`;

export const blogPostsEn: BlogPost[] = [
  {
    slug: "xu-huong-thue-xe-tu-lai-cho-gia-dinh",
    title: "Why families choose self-drive rentals for holiday trips",
    excerpt:
      "Why more families rent a car instead of using their own, and what to prepare for a smoother trip.",
    category: "Tips",
    publishedAt: "25/07/2026",
    readTime: 7,
    heroImage: imageUrl("1549317661-bd32c8ce0db2"),
    heroAlt: "Family car ready for a trip",
    sections: [
      {
        heading: "Why self-drive rentals are gaining popularity",
        paragraphs: [
          "A self-drive rental lets families set their own departure time, stops and luggage. Instead of following a fixed schedule, everyone can adjust the trip around the needs of young children or older travellers.",
          "Costs are easier to control when travelling as a group. One clear rental price, plus fuel and tolls, is often more convenient than buying several separate tickets.",
        ],
        image: imageUrl("1503376780353-7e6692767b70"),
        imageAlt: "Car on a long road",
      },
      {
        heading: "Match the car to your group and luggage",
        paragraphs: [
          "Don't count seats alone. A family of four with a stroller and several suitcases needs more cargo space than four adults on a short trip.",
        ],
        bullets: [
          "A sedan suits short trips with light luggage.",
          "A high-clearance SUV handles mixed roads and heavier luggage.",
          "An MPV suits larger families or those travelling with children.",
        ],
      },
      {
        heading: "Book early for more choices",
        paragraphs: [
          "Family cars sell out quickly during holidays. Book ahead, read the cancellation policy and confirm pickup and return times. On MoveVN you can filter by area, vehicle type and dates to avoid choosing a car that is already booked.",
        ],
      },
    ],
  },
  {
    slug: "checklist-kiem-tra-xe-truoc-khi-nhan",
    title: "A pre-pickup vehicle checklist for first-time renters",
    excerpt:
      "A short inspection routine helps you record the car's real condition and start your trip with confidence.",
    category: "Safety",
    publishedAt: "23/07/2026",
    readTime: 6,
    heroImage: imageUrl("1489824904134-891ab64532f1"),
    heroAlt: "Inspecting the car before pickup",
    sections: [
      {
        heading: "Start with the exterior",
        paragraphs: [
          "Walk around the car in good light. Photograph scratches, dents or anything unusual and compare them with the handover record before signing.",
        ],
        bullets: [
          "Check the glass, lights, mirrors and tyres.",
          "Photograph all four corners and the odometer.",
          "Confirm the current fuel or battery level.",
        ],
        image: imageUrl("1493238792000-8113da705763"),
        imageAlt: "Exterior detail of a car",
      },
      {
        heading: "Check the cabin and documents",
        paragraphs: [
          "Start the engine and test the air conditioning, warning lights, handbrake and basic functions. Make sure the registration, inspection and insurance details match the agreement.",
        ],
      },
      {
        heading: "Confirm only when everything is complete",
        paragraphs: [
          "If anything is unclear, raise it in the booking chat so the conversation is recorded. This gives both renter and owner the same reference if you need to check later.",
        ],
      },
    ],
  },
  {
    slug: "kinh-nghiem-roadtrip-cung-duong-dai",
    title: "How to prepare for a long road trip",
    excerpt:
      "From choosing the car and planning breaks to a weather backup: small steps make a long drive safer.",
    category: "Journeys",
    publishedAt: "20/07/2026",
    readTime: 8,
    heroImage: imageUrl("1500530855697-b586d89ba3ee"),
    heroAlt: "Car on a road trip route",
    sections: [
      {
        heading: "Build a schedule with breaks",
        paragraphs: [
          "A good plan is more than a start and a destination. Split the route into manageable legs and prioritise stops with rest, food and fuel.",
          "If you are new to long drives, take a break every two hours and avoid pushing on when you feel sleepy.",
        ],
        image: imageUrl("1519641471654-76ce0107ad1b"),
        imageAlt: "Road through nature",
      },
      {
        heading: "Prepare a backup plan",
        paragraphs: [
          "Check the forecast, save offline maps and bring a power bank. If the route crosses mountain passes or areas with few services, refuel early.",
        ],
        bullets: [
          "Save the owner's and MoveVN's support numbers.",
          "Carry water, a first-aid kit and warning equipment.",
          "Don't make major route changes without telling your companions.",
        ],
      },
      {
        heading: "Choose a car you feel comfortable in",
        paragraphs: [
          "Driving position, visibility and cargo space matter more than looks. Prioritise a familiar model with the safety features you need for the expected roads.",
        ],
      },
    ],
  },
  {
    slug: "thue-xe-may-kham-pha-thanh-pho",
    title: "Exploring the city by rental motorbike: flexible and safe",
    excerpt:
      "A motorbike takes you deeper into every neighbourhood, and a few basic rules make the experience much better.",
    category: "Motorbikes",
    publishedAt: "17/07/2026",
    readTime: 5,
    heroImage: imageUrl("1558981806-ec527fa84c39"),
    heroAlt: "Motorbike for city exploring",
    sections: [
      {
        heading: "Choose the bike for your distance",
        paragraphs: [
          "Scooters are convenient in the city, with roomy storage and easy handling. Manual bikes use less fuel and suit longer rides or roads with gentle slopes.",
        ],
        image: imageUrl("1524591652733-73fa1ae7b5ee"),
        imageAlt: "Motorbike moving through the city",
      },
      {
        heading: "Check the safety equipment",
        paragraphs: [
          "The helmet must fit and its strap must work. Check the brakes, tyres, indicators, horn and mirrors before leaving the pickup point.",
        ],
      },
      {
        heading: "Respect local traffic flow",
        paragraphs: [
          "Don't ride while looking at a map. Stop in a safe place to check your route, stay in the correct lane and slow down at busy junctions.",
        ],
      },
    ],
  },
  {
    slug: "cach-tinh-chi-phi-thue-xe-minh-bach",
    title: "How to estimate your rental costs before the trip",
    excerpt:
      "The daily rate is only one part of the plan. Here is how to add fuel, tolls and reasonable extras.",
    category: "Costs",
    publishedAt: "14/07/2026",
    readTime: 6,
    heroImage: imageUrl("1494976388531-d1058494cdd8"),
    heroAlt: "Car for a travel plan",
    sections: [
      {
        heading: "Separate fixed and variable costs",
        paragraphs: [
          "Fixed costs usually include the rental and selected services. Variable costs depend on distance, fuel consumption, tolls and parking.",
        ],
        bullets: [
          "Daily or package rental fee.",
          "Fuel or charging costs.",
          "Tolls, parking and delivery fees.",
        ],
      },
      {
        heading: "Read the usage limits carefully",
        paragraphs: [
          "Some cars have a daily mileage limit or area restrictions. Check the terms before booking so you can estimate costs correctly on a long trip.",
        ],
        image: imageUrl("1449965408869-eaa3f722e40d"),
        imageAlt: "Driving and managing trip costs",
      },
      {
        heading: "Keep every agreement in the booking",
        paragraphs: [
          "Add-ons and schedule changes should be confirmed in the system. This keeps the invoice clear and avoids misunderstandings when the trip ends.",
        ],
      },
    ],
  },
  {
    slug: "nhan-xe-tai-san-bay-can-chuan-bi-gi",
    title: "Airport pickup: what to prepare to save time",
    excerpt:
      "A clear meeting point and an updated flight schedule make airport handover much faster.",
    category: "Guides",
    publishedAt: "10/07/2026",
    readTime: 5,
    heroImage: imageUrl("1542296332-2e4473faf563"),
    heroAlt: "Car picking up a passenger at the airport",
    sections: [
      {
        heading: "Send accurate flight details",
        paragraphs: [
          "Provide your flight number, expected landing time and a reachable phone number. If the flight changes, update early so the owner can adjust the handover time.",
        ],
      },
      {
        heading: "Agree on a specific meeting point",
        paragraphs: [
          "Airports have many halls and pickup levels. Instead of naming only the airport, agree on a specific pillar, door or short-term parking area.",
        ],
        image: imageUrl("1436491865332-7a61a109cc05"),
        imageAlt: "Airport terminal area",
      },
      {
        heading: "Prepare your documents in advance",
        paragraphs: [
          "Open the booking, your ID and your driving licence ready for checking. After inspecting the car, confirm the handover record in the system right away.",
        ],
      },
    ],
  },
];