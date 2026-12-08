import type { Language } from '../types/nss';

export interface TranslationDictionary {
  brand: {
    shortTitle: string;
    fullTitle: string;
    collegeName: string;
    institutionUpper: string;
    organizationUpper: string;
    motto: string;
    tagline: string;
    footerStatement: string;
  };
  nav: {
    home: string;
    about: string;
    aboutNss: string;
    aboutUnit: string;
    team: string;
    programs: string;
    activities: string;
    events: string;
    community: string;
    gallery: string;
    bloodDonation: string;
    resources: string;
    notices: string;
    latestUpdates: string;
    blog: string;
    faqs: string;
    merchandise: string;
    cart: string;
    orders: string;
    achievements: string;
    verifyCertificate: string;
    contact: string;
    myHours: string;
    adminDashboard: string;
    signOut: string;
    menu: string;
    openMenu: string;
    closeMenu: string;
    menuAboutGroup: string;
    menuProgramsGroup: string;
    menuResourcesGroup: string;
    usefulResources: string;
  };
  hero: {
    kicker: string;
    titleLine1: string;
    titleLine2: string;
    mottoLabel: string;
    subtitle: string;
    exploreCta: string;
    verifyCta: string;
  };
  stats: {
    heading: string;
    subheading: string;
    volunteers: string;
    activities: string;
    events: string;
    outreach: string;
    bloodDonation: string;
    awaitingDataNote: string;
  };
  home: {
      heroAdminAlt: string;
      heroPrevSlide: string;
      heroNextSlide: string;
      heroSlideLabel: string;
      latestUpdatesKicker: string;
      latestUpdatesHeading: string;
      latestUpdatesSubheading: string;
      viewAllUpdates: string;
      announcementsGroup: string;
      upcomingEventsGroup: string;
      allUpdatesTab: string;
      noAnnouncementsYet: string;
      noUpcomingUpdatesYet: string;
      pinnedNoticeLabel: string;
      objectivesKicker: string;
      objectivesHeading: string;
      objectivesSubheading: string;
      latestEventsHeading: string;
      seeAllEvents: string;
      eventDetailsCta: string;
      recentActivitiesHeading: string;
      seeAllActivities: string;
      viewActivity: string;
      collaboratorsKicker: string;
      collaboratorsHeading: string;
      collaboratorsSubheading: string;
      collaboratorsEmptyNote: string;
      blogPreviewHeading: string;
      blogPreviewSubheading: string;
      voicesKicker: string;
      voicesHeading: string;
      voicesSubheading: string;
      voicesEmptyNote: string;
      voicePrevSlide: string;
      voiceNextSlide: string;
      impactKicker: string;
      impactHeading: string;
      impactSubheading: string;
      impactVolunteers: string;
      impactActivities: string;
      impactVerifiedHours: string;
      impactVisitors: string;
      professorsKicker: string;
      professorsHeading: string;
      professorsSubheading: string;
      professorsEditableTitle: string;
      professorsEditableBody: string;
      professorsEditableRole: string;
      profPrevSlide: string;
      profNextSlide: string;
      introKicker: string;
      introHeading: string;
      introBody: string;
      learnMoreNss: string;
      missionKicker: string;
      missionHeadline: string;
      missionSubheadline: string;
      featuredActivities: string;
      viewAllActivities: string;
      upcomingEvents: string;
      viewAllEvents: string;
      blogHeading: string;
      viewAllBlog: string;
      noBlogYet: string;
      impactStoriesHeading: string;
      storePreviewHeading: string;
      viewStore: string;
      noStoreYet: string;
      featuredGallery: string;
      viewGallery: string;
      latestNotices: string;
      viewAllNotices: string;
      achievementsHeading: string;
      viewAllAchievements: string;
      ctaHeadline: string;
      ctaBody: string;
      ctaButton: string;
      noActivitiesYet: string;
      noEventsYet: string;
      noNoticesYet: string;
      noGalleryYet: string;
      noAchievementsYet: string;
    };
  aboutNss: {
    pageTitle: string;
    pageSubtitle: string;
    introTitle: string;
    introText: string;
    historyTitle: string;
    historyText: string;
    objectivesTitle: string;
    objectives: string[];
    mottoTitle: string;
    mottoText: string;
    symbolTitle: string;
    symbolText: string;
    visionTitle: string;
    visionText: string;
    missionTitle: string;
    missionText: string;
    pillarsTitle: string;
    pillars: { title: string; desc: string }[];
  };
  aboutUnit: {
    pageTitle: string;
    pageSubtitle: string;
    defaultIntro: string;
    defaultVision: string;
    defaultMission: string;
    objectivesTitle: string;
    objectivesList: string[];
    focusAreasTitle: string;
    focusAreas: { title: string; desc: string }[];
    institutionalNote: string;
  };
  team: {
    pageTitle: string;
    pageSubtitle: string;
    allCategories: string;
    emptyState: string;
  };
  activities: {
    pageTitle: string;
    pageSubtitle: string;
    searchPlaceholder: string;
    allCategories: string;
    participants: string;
    venue: string;
    viewDetails: string;
    loadMore: string;
    emptyState: string;
    backToList: string;
    organisingTeam: string;
    downloadReport: string;
  };
  events: {
    pageTitle: string;
    pageSubtitle: string;
    upcoming: string;
    ongoing: string;
    completed: string;
    allEvents: string;
    openNotice: string;
    registrationClosed: string;
    venue: string;
    deadline: string;
    capacity: string;
    eligibility: string;
    instructions: string;
    calendarView: string;
    listView: string;
    emptyState: string;
  };
  gallery: {
    pageTitle: string;
    pageSubtitle: string;
    searchPlaceholder: string;
    allCategories: string;
    photosTab: string;
    videosTab: string;
    albumsTitle: string;
    emptyState: string;
    backToAlbums: string;
  };
  achievements: {
    pageTitle: string;
    pageSubtitle: string;
    recipient: string;
    associatedEvent: string;
    emptyState: string;
  };
  notices: {
    pageTitle: string;
    pageSubtitle: string;
    searchPlaceholder: string;
    allCategories: string;
    pinnedLabel: string;
    downloadPdf: string;
    emptyState: string;
  };
  updates: {
    pageTitle: string;
    pageSubtitle: string;
    searchPlaceholder: string;
    emptyState: string;
    openLink: string;
    includeExpiredLabel: string;
  };
  myHours: {
    pageTitle: string;
    pageSubtitle: string;
    staffNoticeTitle: string;
    staffNoticeBody: string;
    openAdminConsole: string;
    officeRecordsTitle: string;
    officeRecordsBody: string;
    verifyCardDesc: string;
    contactCardDesc: string;
    eventsCardDesc: string;
    targetConfiguredTitle: string;
    privacyNote: string;
    modalTitle: string;
    modalSubtitle: string;
    idInputLabel: string;
    idInputPlaceholder: string;
    enterButton: string;
    checking: string;
    invalidIdError: string;
    notFoundError: string;
    enterIdTrigger: string;
    checkAnotherId: string;
    summaryApproved: string;
    summaryEventHours: string;
    summaryAdjustments: string;
    summaryPending: string;
    eventsParticipated: string;
    lastUpdatedLabel: string;
    downloadPdf: string;
    yearlyBreakdown: string;
    monthlyBreakdown: string;
    historyTitle: string;
    filterAllYears: string;
    filterAllCategories: string;
    filterAllStatuses: string;
    resetFilters: string;
    pendingNote: string;
    noRecordsInFilter: string;
    batchSemesterLabel: string;
    departmentLabel: string;
    statusLabel: string;
    volunteerIdLabel: string;
  };
  verify: {
    pageTitle: string;
    pageSubtitle: string;
    inputLabel: string;
    inputPlaceholder: string;
    verifyButton: string;
    searching: string;
    validStatus: string;
    revokedStatus: string;
    notFoundTitle: string;
    notFoundBody: string;
    certificateId: string;
    recipientName: string;
    certificateType: string;
    eventName: string;
    issueDate: string;
    issuingOrg: string;
    revokedReason: string;
    privacyNotice: string;
  };
  blood: {
    pageTitle: string;
    pageSubtitle: string;
    awarenessTitle: string;
    awarenessBody: string;
    benefitsTitle: string;
    benefits: string[];
    disclaimerTitle: string;
    disclaimerBody: string;
    formTitle: string;
    name: string;
    age: string;
    bloodGroup: string;
    contactNumber: string;
    email: string;
    location: string;
    availability: string;
    consentLabel: string;
    medicalAckLabel: string;
    submitButton: string;
    successMessage: string;
    upcomingCampsTitle: string;
    previousCampsTitle: string;
  };
  contact: {
    pageTitle: string;
    pageSubtitle: string;
    institutionCardTitle: string;
    addressLabel: string;
    emailLabel: string;
    phoneLabel: string;
    hoursLabel: string;
    toBeConfirmed: string;
    formTitle: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    sendButton: string;
    sentSuccess: string;
    mapTitle: string;
    openInMaps: string;
  };
  footer: {
    quickLinks: string;
    portalLinks: string;
    contactInfo: string;
    privacyPolicy: string;
    termsConditions: string;
    copyright: string;
    campusLocation: string;
    getDirections: string;
    openInMaps: string;
    essentialLinks: string;
    followUs: string;
    whatsappOnly: string;
  };
  common: {
    loading: string;
    error: string;
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    publish: string;
    unpublish: string;
    search: string;
    filter: string;
    close: string;
    download: string;
    exportCsv: string;
    status: string;
    date: string;
    actions: string;
    noData: string;
    readMore: string;
  };
  aboutHub: {
    pageTitle: string;
    pageSubtitle: string;
    unitTab: string;
    nssTab: string;
    teamTab: string;
  };
  communityHub: {
    pageTitle: string;
    pageSubtitle: string;
    portalCardTitle: string;
    portalCardDesc: string;
    bloodCardTitle: string;
    bloodCardDesc: string;
    outreachTitle: string;
    outreachBody: string;
    exploreActivities: string;
  };
  resourcesHub: {
    pageTitle: string;
    pageSubtitle: string;
    noticesTitle: string;
    noticesDesc: string;
    blogTitle: string;
    blogDesc: string;
    faqsTitle: string;
    faqsDesc: string;
    galleryTitle: string;
    galleryDesc: string;
    verifyTitle: string;
    verifyDesc: string;
  };
  blog: {
    pageTitle: string;
    pageSubtitle: string;
    searchPlaceholder: string;
    allCategories: string;
    featuredLabel: string;
    minRead: string;
    publishedOn: string;
    byAuthor: string;
    backToBlog: string;
    emptyState: string;
    relatedPosts: string;
  };
  faqs: {
    pageTitle: string;
    pageSubtitle: string;
    searchPlaceholder: string;
    allCategories: string;
    emptyState: string;
    stillHaveQuestions: string;
    contactSupport: string;
  };
  store: {
    pageTitle: string;
    pageSubtitle: string;
    searchPlaceholder: string;
    allCategories: string;
    inStock: string;
    outOfStock: string;
    addToCart: string;
    addedToCart: string;
    sizeLabel: string;
    colorLabel: string;
    quantityLabel: string;
    cartTitle: string;
    emptyCartTitle: string;
    emptyCartBody: string;
    browseStore: string;
    viewCart: string;
    checkout: string;
    subtotal: string;
    shipping: string;
    freeShipping: string;
    total: string;
    codAvailable: string;
    testModeBanner: string;
    placeOrder: string;
    payOnline: string;
    payCod: string;
    simulateSuccessPayment: string;
    simulateFailedPayment: string;
    orderTrackingTitle: string;
    orderTrackingSubtitle: string;
    orderNumberPlaceholder: string;
    trackOrderButton: string;
    orderNotFound: string;
    orderConfirmedTitle: string;
    orderConfirmedNote: string;
    backToStore: string;
    emptyState: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    addressLine: string;
    city: string;
    state: string;
    pinCode: string;
    orderNotes: string;
    paymentMethodTitle: string;
    tabShopProducts: string;
    tabMyCart: string;
    tabTrackOrder: string;
    proceedToCheckout: string;
  };
}

export const DICTIONARY: Record<Language, TranslationDictionary> = {
  en: {
    brand: {
      shortTitle: 'NSS GEC Godda',
      fullTitle: 'National Service Scheme — GEC Godda',
      collegeName: 'Government Engineering College Godda, Jharkhand',
      institutionUpper: 'GOVERNMENT ENGINEERING COLLEGE GODDA',
      organizationUpper: 'NATIONAL SERVICE SCHEME (NSS)',
      motto: 'NOT ME, BUT YOU',
      tagline: 'Empowering Youth, Serving Society.',
      footerStatement: 'Serving Society, Empowering Youth, Building a Better Nation.',
    },
    nav: {
      home: 'Home',
      about: 'About',
      aboutNss: 'About NSS',
      aboutUnit: 'About NSS GEC Godda',
      team: 'Our Team',
      programs: 'Initiatives',
      activities: 'Activities',
      events: 'Events',
      community: 'Community',
      gallery: 'Gallery',
      bloodDonation: 'Blood Donation',
      resources: 'Resources',
      notices: 'Notices',
      latestUpdates: 'Latest Updates',
      blog: 'Blog & Stories',
      faqs: 'FAQs',
      merchandise: 'Merchandise',
      cart: 'Cart',
      orders: 'Track Order',
      achievements: 'Achievements',
      verifyCertificate: 'Verify Certificate',
      contact: 'Contact',
      myHours: 'My Hours',
      adminDashboard: 'Admin Console',
      signOut: 'Sign Out',
      menu: 'Menu',
      openMenu: 'Open navigation menu',
      closeMenu: 'Close navigation menu',
      menuAboutGroup: 'Institution & Leadership',
      menuProgramsGroup: 'Initiatives & Impact',
      menuResourcesGroup: 'Resources & Participation',
      usefulResources: 'Useful Resources',
    },
    hero: {
      kicker: 'Government Engineering College Godda · Jharkhand, India',
      titleLine1: 'GOVERNMENT ENGINEERING COLLEGE GODDA',
      titleLine2: 'NATIONAL SERVICE SCHEME (NSS)',
      mottoLabel: 'NOT ME, BUT YOU',
      subtitle:
        'Empowering engineering youth through structured community engagement, rural literacy, campus sustainability, and selfless civic service.',
      exploreCta: 'Explore Activities',
      verifyCta: 'Verify Certificate',
    },
    stats: {
      heading: 'Unit Impact & Records',
      subheading: 'Official figures managed and verified by the NSS GEC Godda unit administration.',
      volunteers: 'Total Volunteers',
      activities: 'Total Activities',
      events: 'Total Events',
      outreach: 'Community Outreach Initiatives',
      bloodDonation: 'Blood Donation Initiatives',
      awaitingDataNote: 'Metrics reflect verified database records and administrator-confirmed unit figures.',
    },
    home: {
      heroAdminAlt: 'Administrative building of Government Engineering College Godda, Jharkhand',
      heroPrevSlide: 'Previous campus slide',
      heroNextSlide: 'Next campus slide',
      heroSlideLabel: 'Campus highlights gallery',
      latestUpdatesKicker: 'Institutional Bulletins',
      latestUpdatesHeading: 'Latest Updates',
      latestUpdatesSubheading:
        'Official unit announcements, notices, and scheduled campus & community programmes.',
      viewAllUpdates: 'View All Updates',
      announcementsGroup: 'Announcements',
      upcomingEventsGroup: 'Upcoming Events',
      allUpdatesTab: 'All Updates',
      noAnnouncementsYet: 'No active unit announcements at this time.',
      noUpcomingUpdatesYet: 'No upcoming events scheduled in updates right now.',
      pinnedNoticeLabel: 'Pinned',
      objectivesKicker: 'National Service Scheme · Purpose',
      objectivesHeading: 'Our Objectives',
      objectivesSubheading:
        'Core principles guiding engineering youth at Government Engineering College Godda toward civic duty and community development.',
      latestEventsHeading: 'Our Latest Events',
      seeAllEvents: 'View All Events',
      eventDetailsCta: 'View Details',
      recentActivitiesHeading: 'Recent Activities',
      seeAllActivities: 'View All Activities',
      viewActivity: 'View Details',
      collaboratorsKicker: 'Verified Partnerships',
      collaboratorsHeading: 'Our Collaborators',
      collaboratorsSubheading:
        'Institutional bodies, public health partners, and civic organizations supporting NSS GEC Godda programmes.',
      collaboratorsEmptyNote:
        'Verified collaborators and institutional partners will appear here once configured by unit administrators in the CMS.',
      blogPreviewHeading: 'Blog & Stories',
      blogPreviewSubheading:
        'Field reflections, outreach stories, and youth perspectives from NSS GEC Godda.',
      voicesKicker: 'Reflections & Leadership',
      voicesHeading: 'Voices of NSS GEC Godda',
      voicesSubheading:
        'Verified reflections from Government Engineering College Godda leadership, Programme Officers, volunteers, and collaborators.',
      voicesEmptyNote:
        'Verified and consented voices from GEC Godda faculty, officers, and volunteers will appear here once approved in the Admin CMS.',
      voicePrevSlide: 'Previous voice',
      voiceNextSlide: 'Next voice',
      impactKicker: 'Verified Unit Footprint',
      impactHeading: 'Our Impact at a Glance',
      impactSubheading:
        'Database-verified participation totals, approved community service hours, and live website visits.',
      impactVolunteers: 'Registered Volunteers',
      impactActivities: 'Activities Completed',
      impactVerifiedHours: 'Total Verified Service Hours',
      impactVisitors: 'Website Visitors',
      professorsKicker: 'Faculty & Institutional Guidance',
      professorsHeading: "Professors' Thoughts & Faculty Messages",
      professorsSubheading:
        'Guidance and reflections from Government Engineering College Godda faculty and NSS Programme Officers.',
      professorsEditableTitle: 'Verified Faculty Messages Ready for Publication',
      professorsEditableBody:
        'Authorized faculty quotes, photographs, designations, and department affiliations can be added and managed directly from the Admin Console CMS.',
      professorsEditableRole: 'Editable via Admin CMS · Faculty & Programme Officers',
      profPrevSlide: 'Previous faculty message',
      profNextSlide: 'Next faculty message',
      introKicker: 'About NSS GEC Godda',
      introHeading: 'Education Through Community Service',
      introBody:
        'The National Service Scheme (NSS) is a Central Sector Scheme of the Government of India, Ministry of Youth Affairs & Sports, enabling college students to develop personality and civic responsibility through sustained community engagement.',
      learnMoreNss: 'Explore About Us',
      missionKicker: 'Guiding Philosophy',
      missionHeadline: 'NOT ME, BUT YOU',
      missionSubheadline:
        'Selfless civic duty, campus leadership, and sustained grassroots outreach rooted in engineering empathy across Godda district.',
      featuredActivities: 'Featured Activities',
      viewAllActivities: 'View All Activities',
      upcomingEvents: 'Upcoming Events',
      viewAllEvents: 'View Event Calendar',
      blogHeading: 'Stories & Unit Reflections',
      viewAllBlog: 'Read All Articles',
      noBlogYet: 'Stories and field reflections will appear here once published by unit administrators.',
      impactStoriesHeading: 'Volunteer Impact & Recognitions',
      storePreviewHeading: 'Official NSS Merchandise',
      viewStore: 'Visit Merchandise Store',
      noStoreYet: 'Official unit merchandise items will appear here once listed by administration.',
      featuredGallery: 'Campus & Field Gallery',
      viewGallery: 'Open Full Gallery',
      latestNotices: 'Latest Notices & Circulars',
      viewAllNotices: 'All Notices',
      achievementsHeading: 'Awards & Recognitions',
      viewAllAchievements: 'All Achievements',
      ctaHeadline: 'Serving Society With Engineering Empathy.',
      ctaBody:
        'Explore verified NSS activities, community outreach drives, and public service programmes across Government Engineering College Godda and Jharkhand.',
      ctaButton: 'Explore Events',
      noActivitiesYet: 'No published activity reports yet. Unit administrators can publish activities from the dashboard.',
      noEventsYet: 'No upcoming events scheduled at the moment. Check back soon or explore completed camps.',
      noNoticesYet: 'No active circulars or notices published yet.',
      noGalleryYet: 'Gallery albums will appear here once published by the unit administration.',
      noAchievementsYet: 'Verified unit and volunteer recognitions will appear here once published.',
    },
    aboutNss: {
      pageTitle: 'About National Service Scheme (NSS)',
      pageSubtitle: 'A nationwide youth development programme under the Ministry of Youth Affairs & Sports, Government of India.',
      introTitle: 'Introduction to NSS',
      introText:
        'The National Service Scheme (NSS) provides students in universities and technical institutions an organized opportunity to participate in nation-building activities and social welfare programmes alongside their academic curriculum.',
      historyTitle: 'Historical Background',
      historyText:
        'Launched on 24 September 1969 during Mahatma Gandhi’s birth centenary year in 37 universities, NSS grew out of recommendations from the University Grants Commission and education commissions advocating student involvement in national service.',
      objectivesTitle: 'Core Objectives of NSS',
      objectives: [
        'Understand the community in which students work and understand themselves in relation to their community.',
        'Identify the needs and problems of the community and involve students in problem-solving processes.',
        'Develop a sense of social and civic responsibility among youth.',
        'Utilize academic and technical knowledge in finding practical solutions to individual and community problems.',
        'Develop competence required for group-living, leadership, and sharing of responsibilities.',
        'Gain skills in mobilizing community participation and acquire democratic attitudes and national integration.',
      ],
      mottoTitle: 'Motto: Not Me, But You',
      mottoText:
        'The motto of NSS — "Not Me, But You" — reflects the essence of democratic living and upholds the need for selfless service. It teaches volunteers to appreciate another person’s point of view and show consideration for fellow human beings.',
      symbolTitle: 'Significance of the NSS Symbol',
      symbolText:
        'The NSS badge is inspired by the giant Rath Wheel of the Konark Sun Temple in Odisha. The eight bars represent the 24 hours of the day, reminding the wearer to be ready for service to the nation around the clock. Red signifies energy and vibrant youth; Navy Blue signifies the cosmos and commitment to human welfare.',
      visionTitle: 'Vision',
      visionText: 'To build socially conscious, disciplined, and compassionate student citizens committed to inclusive community development.',
      missionTitle: 'Mission',
      missionText: 'To channel student energy into structured outreach, public health, environmental stewardship, and civic awareness.',
      pillarsTitle: 'Four Pillars of NSS Engagement',
      pillars: [
        { title: 'Social Responsibility', desc: 'Standing alongside communities in health, sanitation, and civic welfare drives.' },
        { title: 'Community Service', desc: 'Regular campus and adopted-village outreach addressing real local needs.' },
        { title: 'Youth Empowerment', desc: 'Cultivating teamwork, public speaking, project planning, and leadership.' },
        { title: 'Nation-Building', desc: 'Strengthening constitutional values, harmony, and sustainable development.' },
      ],
    },
    aboutUnit: {
      pageTitle: 'About NSS GEC Godda',
      pageSubtitle: 'The official student service unit of Government Engineering College Godda, Jharkhand.',
      defaultIntro:
        'The NSS unit at Government Engineering College Godda engages engineering undergraduates in structured community outreach, campus sustainability, public health awareness, and social service across Godda district and surrounding areas.',
      defaultVision:
        'To nurture socially responsible engineers at GEC Godda who apply technical discipline and empathy toward rural and civic upliftment.',
      defaultMission:
        'To conduct impactful regular activities, special camps, blood donation awareness drives, and educational outreach in collaboration with local institutions and community stakeholders.',
      objectivesTitle: 'Unit Objectives',
      objectivesList: [
        'Encourage active student participation across all engineering departments at GEC Godda.',
        'Collaborate with district health, forest, and educational bodies for verified social impact.',
        'Maintain transparent volunteer records, attendance, and verifiable service certificates.',
        'Promote civic awareness, digital literacy, environmental conservation, and road safety.',
      ],
      focusAreasTitle: 'Community & Institutional Engagement',
      focusAreas: [
        { title: 'Community Engagement', desc: 'Outreach programmes connecting engineering students with local villages and schools.' },
        { title: 'Social Awareness Initiatives', desc: 'Campaigns on health, voter awareness, road safety, and cleanliness.' },
        { title: 'Student Participation', desc: 'Department-wide volunteer enrolment, leadership roles, and peer coordination.' },
        { title: 'Institutional Collaboration', desc: 'Coordinated drives with college administration, medical teams, and district authorities.' },
      ],
      institutionalNote:
        'Institutional unit statistics, establishment records, and officer directories are maintained exclusively through verified administrative updates.',
    },
    team: {
      pageTitle: 'Our Team & Leadership',
      pageSubtitle: 'Programme Coordinator, Programme Officers, student office bearers, and active NSS GEC Godda volunteers.',
      allCategories: 'All Roles',
      emptyState: 'No team profiles have been published yet. Administrators can add and publish verified unit officers and student leaders from the Admin Console.',
    },
    activities: {
      pageTitle: 'Activities & Service Reports',
      pageSubtitle: 'Documented community service drives, awareness campaigns, and special initiatives by NSS GEC Godda.',
      searchPlaceholder: 'Search activities by title, venue, or keyword...',
      allCategories: 'All Categories',
      participants: 'Participants',
      venue: 'Venue',
      viewDetails: 'View Details',
      loadMore: 'Load More Activities',
      emptyState: 'No published activities match your current filter.',
      backToList: 'Back to Activities',
      organisingTeam: 'Organising Team',
      downloadReport: 'Download Activity Report',
    },
    events: {
      pageTitle: 'Events & Schedules',
      pageSubtitle: 'Explore upcoming NSS programmes, inspect camp schedules, and review completed event reports.',
      upcoming: 'Upcoming',
      ongoing: 'Ongoing',
      completed: 'Completed',
      allEvents: 'All Events',
      openNotice: 'Schedule Open · Contact Unit Office',
      registrationClosed: 'Schedule Closed',
      venue: 'Venue',
      deadline: 'Reporting Deadline',
      capacity: 'Capacity',
      eligibility: 'Eligibility',
      instructions: 'Participant Instructions',
      calendarView: 'Calendar View',
      listView: 'List View',
      emptyState: 'No events found in this category.',
    },
    gallery: {
      pageTitle: 'Digital Gallery',
      pageSubtitle: 'Verified photographs and video highlights from NSS GEC Godda campaigns and camps.',
      searchPlaceholder: 'Search albums or captions...',
      allCategories: 'All Categories',
      photosTab: 'Photo Albums',
      videosTab: 'Videos',
      albumsTitle: 'Albums',
      emptyState: 'No published gallery media found for this filter.',
      backToAlbums: 'Back to Albums',
    },
    achievements: {
      pageTitle: 'Achievements & Recognitions',
      pageSubtitle: 'Verified institutional honours, NSS awards, and volunteer recognitions.',
      recipient: 'Recipient',
      associatedEvent: 'Associated Event',
      emptyState: 'No achievements have been published yet. Verified awards added by unit administrators will appear here.',
    },
    notices: {
      pageTitle: 'Digital Notice Board',
      pageSubtitle: 'Official circulars, volunteer instructions, and upcoming programme announcements.',
      searchPlaceholder: 'Search notices and circulars...',
      allCategories: 'All Notices',
      pinnedLabel: 'Pinned',
      downloadPdf: 'Download Attachment',
      emptyState: 'No published notices match your search.',
    },
    updates: {
      pageTitle: 'Latest Updates Archive',
      pageSubtitle: 'Browse verified announcements and upcoming events from NSS GEC Godda.',
      searchPlaceholder: 'Search updates by title, summary, or venue...',
      emptyState: 'No published updates match your active filter.',
      openLink: 'Open Notice / Reference',
      includeExpiredLabel: 'Show expired archive items',
    },
    myHours: {
      pageTitle: 'NSS Service Hours',
      pageSubtitle:
        'Check your verified NSS GEC Godda community service hours using your official Unique Volunteer ID.',
      staffNoticeTitle: 'Administrative Account Signed In',
      staffNoticeBody:
        'You are signed in with a unit staff account. Use the Admin Console to verify attendance, approve service hours, and export statements.',
      openAdminConsole: 'Open Service Hours Console',
      officeRecordsTitle: 'Officer-Managed Service Hours & Statements',
      officeRecordsBody:
        'NSS community service hours for regular activities, special camps, and adjustments are maintained and verified by authorized NSS Programme Officers. Enter your Unique Volunteer ID to view your verified record, or use the quick links below.',
      verifyCardDesc: 'Check authenticity of any issued NSS GEC Godda certificate using its unique certificate ID.',
      contactCardDesc: 'Contact NSS Programme Officers or unit coordinators for official hours statement requests.',
      eventsCardDesc: 'Browse upcoming NSS programmes, camp schedules, and completed community service reports.',
      targetConfiguredTitle: 'Configured Unit Targets & Milestones',
      privacyNote:
        'Privacy protection active — personal contact details (email, mobile, address, registration number) are never exposed on the public hours lookup.',
      modalTitle: 'Check Your NSS Service Hours',
      modalSubtitle:
        'Enter your Unique NSS Volunteer ID issued by NSS GEC Godda and press Enter to view your service hours.',
      idInputLabel: 'Unique NSS Volunteer ID',
      idInputPlaceholder: 'e.g. NSS-GECG-2026-0001',
      enterButton: 'Enter & View Hours',
      checking: 'Checking hours ledger...',
      invalidIdError: 'Please enter a valid Unique Volunteer ID (e.g. NSS-GECG-2026-0001).',
      notFoundError: 'No verified NSS hours record was found for that Volunteer ID. Contact your Programme Officer if your ID has not been synced yet.',
      enterIdTrigger: 'Enter Unique Volunteer ID',
      checkAnotherId: 'Check Another ID',
      summaryApproved: 'Total Approved Hours',
      summaryEventHours: 'Approved Event Hours',
      summaryAdjustments: 'Prior / Camp Adjustments',
      summaryPending: 'Pending Officer Approval',
      eventsParticipated: 'Approved Events',
      lastUpdatedLabel: 'Last Updated',
      downloadPdf: 'Download Statement (PDF)',
      yearlyBreakdown: 'Yearly Service Breakdown',
      monthlyBreakdown: 'Recent Monthly Breakdown',
      historyTitle: 'Event-Wise Service Hours History',
      filterAllYears: 'All Years',
      filterAllCategories: 'All Categories',
      filterAllStatuses: 'All Statuses',
      resetFilters: 'Reset Filters',
      pendingNote: 'Pending verification records remain strictly excluded from your approved hours total until confirmed by an officer.',
      noRecordsInFilter: 'No service hours entries match your active filters.',
      batchSemesterLabel: 'Batch / Semester',
      departmentLabel: 'Department',
      statusLabel: 'Membership',
      volunteerIdLabel: 'Volunteer ID',
    },
    verify: {
      pageTitle: 'Certificate Verification Portal',
      pageSubtitle: 'Verify the authenticity of any certificate issued by NSS Government Engineering College Godda.',
      inputLabel: 'Certificate ID',
      inputPlaceholder: 'Enter Certificate ID (e.g. CERT-GECG-2026-0001)',
      verifyButton: 'Verify Authenticity',
      searching: 'Checking official database...',
      validStatus: 'Authentic Certificate',
      revokedStatus: 'Revoked Certificate',
      notFoundTitle: 'Certificate Record Not Found',
      notFoundBody: 'No certificate matches that identifier in the official NSS GEC Godda database.',
      certificateId: 'Certificate ID',
      recipientName: 'Recipient Name',
      certificateType: 'Certificate Type',
      eventName: 'Event / Programme',
      issueDate: 'Issue Date',
      issuingOrg: 'Issuing Organisation',
      revokedReason: 'Revocation Note',
      privacyNotice: 'For student privacy, verification displays only official certificate authenticity details.',
    },
    blood: {
      pageTitle: 'Blood Donation Initiative',
      pageSubtitle: 'Voluntary blood donation awareness, campus camp updates, and confidential donor pledge registration.',
      awarenessTitle: 'Why Voluntary Blood Donation Matters',
      awarenessBody:
        'A single unit of donated blood can support multiple patients during emergencies, surgeries, and chronic treatments. NSS GEC Godda organizes awareness sessions and collaborates with licensed hospital blood banks for voluntary camps.',
      benefitsTitle: 'Community Impact & Responsibilities',
      benefits: [
        'Supports emergency hospital reserves in Godda and neighbouring districts.',
        'Encourages regular, safe, non-remunerated voluntary blood donation among healthy youth.',
        'Includes pre-donation screening conducted strictly by authorized medical teams.',
      ],
      disclaimerTitle: 'Important Medical Eligibility Disclaimer',
      disclaimerBody:
        'Submitting this form is a voluntary expression of willingness to be contacted and does NOT constitute medical eligibility confirmation. Final eligibility to donate blood is always assessed in person by qualified medical professionals at the blood bank or camp site.',
      formTitle: 'Confidential Donor Pledge Registration',
      name: 'Full Name',
      age: 'Age (18–65)',
      bloodGroup: 'Blood Group',
      contactNumber: 'Contact Number',
      email: 'Email Address',
      location: 'Current Location / Hostel',
      availability: 'Availability',
      consentLabel: 'I consent to be contacted by authorized NSS GEC Godda coordinators during blood donation camps or urgent requests.',
      medicalAckLabel: 'I understand that this registration is not a medical clearance and final donor screening is performed by licensed medical professionals.',
      submitButton: 'Submit Confidential Donor Pledge',
      successMessage: 'Thank you. Your confidential donor pledge has been securely recorded. Donor contact details are never displayed publicly.',
      upcomingCampsTitle: 'Upcoming Blood Donation Camps',
      previousCampsTitle: 'Previous Camps & Drives',
    },
    contact: {
      pageTitle: 'Contact NSS GEC Godda',
      pageSubtitle: 'Reach out to the National Service Scheme unit at Government Engineering College Godda.',
      institutionCardTitle: 'Institutional Details',
      addressLabel: 'Address',
      emailLabel: 'Official Email',
      phoneLabel: 'Contact Number',
      hoursLabel: 'Unit Office Hours',
      toBeConfirmed: 'To be updated by Unit Admin',
      formTitle: 'Send a Message',
      name: 'Your Name',
      email: 'Email Address',
      subject: 'Subject',
      message: 'Message',
      sendButton: 'Send Inquiry',
      sentSuccess: 'Your message has been delivered to the NSS GEC Godda administrative inbox.',
      mapTitle: 'Campus Location — Chatra, Poreyahat, Godda',
      openInMaps: 'Open in Google Maps',
    },
    footer: {
      quickLinks: 'Quick Links',
      portalLinks: 'Portals & Services',
      contactInfo: 'Contact Info',
      privacyPolicy: 'Privacy Policy',
      termsConditions: 'Terms & Conditions',
      copyright: '© 2026 NSS Government Engineering College Godda. All rights reserved.',
      campusLocation: 'Campus Location',
      getDirections: 'Get Directions',
      openInMaps: 'Open in Google Maps',
      essentialLinks: 'Essential Links',
      followUs: 'Follow Us',
      whatsappOnly: 'WhatsApp Only',
    },
    common: {
      loading: 'Loading...',
      error: 'Unable to complete action. Please try again.',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      publish: 'Publish',
      unpublish: 'Unpublish',
      search: 'Search',
      filter: 'Filter',
      close: 'Close',
      download: 'Download',
      exportCsv: 'Export CSV',
      status: 'Status',
      date: 'Date',
      actions: 'Actions',
      noData: 'No records available.',
      readMore: 'Read More',
    },
    aboutHub: {
      pageTitle: 'About NSS GEC Godda',
      pageSubtitle: 'National Service Scheme principles, our Government Engineering College Godda unit, and verified unit leadership.',
      unitTab: 'GEC Godda Unit',
      nssTab: 'About NSS',
      teamTab: 'Leadership & Team',
    },
    communityHub: {
      pageTitle: 'Community & Outreach Hub',
      pageSubtitle: 'Explore NSS GEC Godda community drives, scheduled events, or support campus and regional blood donation outreach.',
      portalCardTitle: 'Events & Camp Schedules',
      portalCardDesc: 'Browse upcoming NSS programmes, special camp schedules, venues, and completed service reports.',
      bloodCardTitle: 'Blood Donation Cell',
      bloodCardDesc: 'Read donor guidelines, inspect upcoming camps, and submit a confidential donor pledge.',
      outreachTitle: 'Campus & Village Outreach',
      outreachBody: 'NSS GEC Godda connects undergraduate engineers with schools, health centres, and rural communities across Godda district.',
      exploreActivities: 'Browse Field Activities',
    },
    resourcesHub: {
      pageTitle: 'Resources & Knowledge Hub',
      pageSubtitle: 'Official circulars, institutional stories, frequently asked questions, media archives, and certificate verification.',
      noticesTitle: 'Notices & Circulars',
      noticesDesc: 'Official unit instructions, special camp schedules, and downloadable institutional circulars.',
      blogTitle: 'Blog & Field Stories',
      blogDesc: 'Student reflections, outreach summaries, and verified civic service stories.',
      faqsTitle: 'Frequently Asked Questions',
      faqsDesc: 'Quick answers on NSS enrolment, 120-hour service norms, certificates, and merchandise orders.',
      galleryTitle: 'Digital Gallery',
      galleryDesc: 'Curated campus plantation, camp, and community drive photographs and videos.',
      verifyTitle: 'Verify Certificate',
      verifyDesc: 'Validate any official NSS GEC Godda certificate using its unique certificate ID.',
    },
    blog: {
      pageTitle: 'NSS Stories & Reflections',
      pageSubtitle: 'Field dispatches, civic reflections, and unit highlights from NSS Government Engineering College Godda.',
      searchPlaceholder: 'Search articles by title, author, or topic...',
      allCategories: 'All Topics',
      featuredLabel: 'Featured Story',
      minRead: 'min read',
      publishedOn: 'Published',
      byAuthor: 'By',
      backToBlog: 'Back to All Articles',
      emptyState: 'No articles match your filter yet.',
      relatedPosts: 'More Unit Stories',
    },
    faqs: {
      pageTitle: 'Frequently Asked Questions',
      pageSubtitle: 'Clear answers regarding NSS volunteer membership, attendance hours, certificates, and store orders.',
      searchPlaceholder: 'Search questions...',
      allCategories: 'All Categories',
      emptyState: 'No published FAQs match your current filter.',
      stillHaveQuestions: 'Need further clarification from the NSS unit office?',
      contactSupport: 'Contact Unit Office',
    },
    store: {
      pageTitle: 'Official NSS GEC Godda Merchandise',
      pageSubtitle: 'Institutional apparel, pins, and volunteer kits supporting unit student welfare initiatives.',
      searchPlaceholder: 'Search merchandise by name or category...',
      allCategories: 'All Items',
      inStock: 'In Stock',
      outOfStock: 'Out of Stock',
      addToCart: 'Add to Cart',
      addedToCart: 'Added to Cart',
      sizeLabel: 'Select Size',
      colorLabel: 'Select Color',
      quantityLabel: 'Quantity',
      cartTitle: 'Your Store Bag',
      emptyCartTitle: 'Your cart is empty',
      emptyCartBody: 'Explore official NSS GEC Godda T-shirts, badges, and volunteer gear to add items.',
      browseStore: 'Browse Merchandise',
      viewCart: 'Review Cart',
      checkout: 'Checkout',
      subtotal: 'Subtotal',
      shipping: 'Shipping',
      freeShipping: 'Free',
      total: 'Total Payable',
      codAvailable: 'Cash on Delivery Eligible',
      testModeBanner: 'Sandbox Test Checkout Active — Simulated online payments are marked as test orders and never charge real cards.',
      placeOrder: 'Confirm Merchandise Order',
      payOnline: 'Pay Online (Razorpay)',
      payCod: 'Cash on Delivery (COD)',
      simulateSuccessPayment: 'Simulate Successful Test Payment',
      simulateFailedPayment: 'Simulate Payment Failure',
      orderTrackingTitle: 'Track Your Order',
      orderTrackingSubtitle: 'Check confirmation, payment, and dispatch updates using your Order Number.',
      orderNumberPlaceholder: 'Enter Order Number (e.g. NSS-ORD-2026-...)',
      trackOrderButton: 'Track Order',
      orderNotFound: 'No order found matching that Order Number.',
      orderConfirmedTitle: 'Order Recorded Successfully',
      orderConfirmedNote: 'Save your Order Number to track fulfillment status below anytime.',
      backToStore: 'Back to Merchandise Store',
      emptyState: 'No merchandise items are currently listed in this category.',
      customerName: 'Recipient Full Name',
      customerEmail: 'Email Address',
      customerPhone: '10-Digit Mobile Number',
      addressLine: 'Campus Hostel / Street Address',
      city: 'City / Town',
      state: 'State',
      pinCode: '6-Digit PIN Code',
      orderNotes: 'Delivery Instructions (Optional)',
      paymentMethodTitle: 'Payment Method',
      tabShopProducts: 'Shop Products',
      tabMyCart: 'My Cart',
      tabTrackOrder: 'Track My Order',
      proceedToCheckout: 'Proceed to Checkout',
    },
  },
  hi: {
    brand: {
      shortTitle: 'एनएसएस जीईसी गोड्डा',
      fullTitle: 'राष्ट्रीय सेवा योजना — जीईसी गोड्डा',
      collegeName: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा, झारखंड',
      institutionUpper: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा',
      organizationUpper: 'राष्ट्रीय सेवा योजना (एनएसएस)',
      motto: 'मैं नहीं, बल्कि आप',
      tagline: 'युवा सशक्तिकरण, समाज सेवा।',
      footerStatement: 'समाज सेवा, युवा सशक्तिकरण, एक बेहतर राष्ट्र का निर्माण।',
    },
    nav: {
      home: 'मुख्य पृष्ठ',
      about: 'परिचय',
      aboutNss: 'एनएसएस के बारे में',
      aboutUnit: 'एनएसएस जीईसी गोड्डा',
      team: 'हमारी टीम',
      programs: 'पहल',
      activities: 'गतिविधियाँ',
      events: 'कार्यक्रम',
      community: 'समुदाय',
      gallery: 'गैलरी',
      bloodDonation: 'रक्तदान',
      resources: 'संसाधन',
      notices: 'सूचना पट्ट',
      latestUpdates: 'नवीनतम अपडेट',
      blog: 'ब्लॉग एवं लेख',
      faqs: 'सामान्य प्रश्न',
      merchandise: 'मर्चेंडाइज',
      cart: 'कार्ट',
      orders: 'ऑर्डर ट्रैक करें',
      achievements: 'उपलब्धियाँ',
      verifyCertificate: 'प्रमाणपत्र सत्यापन',
      contact: 'संपर्क',
      myHours: 'मेरे घंटे',
      adminDashboard: 'एडमिन डैशबोर्ड',
      signOut: 'लॉग आउट',
      menu: 'मेनू',
      openMenu: 'नेविगेशन मेनू खोलें',
      closeMenu: 'नेविगेशन मेनू बंद करें',
      menuAboutGroup: 'संस्थान एवं नेतृत्व',
      menuProgramsGroup: 'गतिविधियाँ एवं पहल',
      menuResourcesGroup: 'संसाधन एवं सहभागिता',
      usefulResources: 'उपयोगी संसाधन',
    },
    hero: {
      kicker: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा · झारखंड, भारत',
      titleLine1: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा',
      titleLine2: 'राष्ट्रीय सेवा योजना (एनएसएस)',
      mottoLabel: 'मैं नहीं, बल्कि आप',
      subtitle:
        'सामुदायिक सहभागिता, ग्रामीण साक्षरता, परिसर हरियाली और निःस्वार्थ समाज सेवा के माध्यम से अभियांत्रिकी युवाओं का सशक्तिकरण।',
      exploreCta: 'गतिविधियाँ देखें',
      verifyCta: 'प्रमाणपत्र सत्यापित करें',
    },
    stats: {
      heading: 'इकाई प्रभाव एवं अभिलेख',
      subheading: 'एनएसएस जीईसी गोड्डा प्रशासन द्वारा सत्यापित एवं प्रबंधित आधिकारिक आंकड़े।',
      volunteers: 'कुल स्वयंसेवक',
      activities: 'कुल गतिविधियाँ',
      events: 'कुल कार्यक्रम',
      outreach: 'सामुदायिक संपर्क पहल',
      bloodDonation: 'रक्तदान पहल',
      awaitingDataNote: 'आंकड़े सत्यापित डेटाबेस अभिलेखों और प्रशासनिक पुष्टि पर आधारित हैं।',
    },
    home: {
      heroAdminAlt: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा, झारखंड का प्रशासनिक भवन',
      heroPrevSlide: 'पिछली तस्वीर',
      heroNextSlide: 'अगली तस्वीर',
      heroSlideLabel: 'परिसर मुख्य झलकियाँ',
      latestUpdatesKicker: 'संस्थागत सूचना बुलेटिन',
      latestUpdatesHeading: 'नवीनतम अपडेट',
      latestUpdatesSubheading:
        'आधिकारिक इकाई घोषणाएँ, सूचनाएँ और आगामी कार्यक्रम विवरण।',
      viewAllUpdates: 'सभी अपडेट देखें',
      announcementsGroup: 'घोषणाएँ',
      upcomingEventsGroup: 'आगामी कार्यक्रम',
      allUpdatesTab: 'सभी अपडेट',
      noAnnouncementsYet: 'वर्तमान में कोई सक्रिय घोषणा उपलब्ध नहीं है।',
      noUpcomingUpdatesYet: 'वर्तमान में कोई आगामी कार्यक्रम निर्धारित नहीं है।',
      pinnedNoticeLabel: 'पिन किया गया',
      objectivesKicker: 'राष्ट्रीय सेवा योजना · उद्देश्य',
      objectivesHeading: 'हमारे उद्देश्य',
      objectivesSubheading:
        'राजकीय अभियंत्रण महाविद्यालय गोड्डा के विद्यार्थियों को नागरिक कर्तव्य और सामुदायिक विकास से जोड़ने वाले प्रमुख लक्ष्य।',
      latestEventsHeading: 'हमारे नवीनतम कार्यक्रम',
      seeAllEvents: 'सभी कार्यक्रम देखें',
      eventDetailsCta: 'विवरण देखें',
      recentActivitiesHeading: 'हालिया गतिविधियाँ',
      seeAllActivities: 'सभी गतिविधियाँ देखें',
      viewActivity: 'विवरण देखें',
      collaboratorsKicker: 'सत्यापित सहयोगी',
      collaboratorsHeading: 'हमारे सहयोगी संस्थान',
      collaboratorsSubheading:
        'एनएसएस जीईसी गोड्डा के अभियानों को सहयोग प्रदान करने वाले संस्थान, स्वास्थ्य केंद्र और सामाजिक संगठन।',
      collaboratorsEmptyNote:
        'प्रशासनिक डैशबोर्ड (CMS) में सत्यापित सहयोगी जोड़े जाने के बाद यहाँ उनके लोगो और नाम प्रदर्शित होंगे।',
      blogPreviewHeading: 'ब्लॉग एवं सेवा कथाएँ',
      blogPreviewSubheading:
        'एनएसएस जीईसी गोड्डा से स्वयंसेवक अनुभव, सामुदायिक सेवा कथाएँ और विचार लेख।',
      voicesKicker: 'विचार एवं नेतृत्व',
      voicesHeading: 'एनएसएस जीईसी गोड्डा की आवाज़ें',
      voicesSubheading:
        'राजकीय अभियंत्रण महाविद्यालय गोड्डा के संकाय, कार्यक्रम अधिकारियों, स्वयंसेवकों और सहयोगियों के सत्यापित विचार।',
      voicesEmptyNote:
        'प्रशासन द्वारा अनुमोदित एवं सहमति-प्राप्त विचार एडमिन CMS से जोड़े जाने के बाद यहाँ प्रदर्शित होंगे।',
      voicePrevSlide: 'पिछला विचार',
      voiceNextSlide: 'अगला विचार',
      impactKicker: 'सत्यापित इकाई प्रभाव',
      impactHeading: 'एक नज़र में हमारा प्रभाव',
      impactSubheading:
        'डेटाबेस-सत्यापित स्वयंसेवक संख्या, अनुमोदित सेवा घंटे और लाइव वेबसाइट आगंतुक आंकड़े।',
      impactVolunteers: 'पंजीकृत स्वयंसेवक',
      impactActivities: 'पूर्ण गतिविधियाँ',
      impactVerifiedHours: 'कुल सत्यापित सेवा घंटे',
      impactVisitors: 'वेबसाइट आगंतुक',
      professorsKicker: 'संकाय एवं प्राध्यापक मार्गदर्शन',
      professorsHeading: 'प्राध्यापकों के विचार एवं संदेश',
      professorsSubheading:
        'राजकीय अभियंत्रण महाविद्यालय गोड्डा के प्राध्यापकों और एनएसएस कार्यक्रम अधिकारियों के प्रेरक विचार।',
      professorsEditableTitle: 'सत्यापित प्राध्यापक संदेश प्रकाशन हेतु तैयार',
      professorsEditableBody:
        'प्राधिकृत प्राध्यापकों के विचार, छायाचित्र, पदनाम और विभाग विवरण सीधे एडमिन डैशबोर्ड (CMS) से जोड़े एवं संपादित किए जा सकते हैं।',
      professorsEditableRole: 'एडमिन CMS द्वारा संपादन योग्य · संकाय एवं कार्यक्रम अधिकारी',
      profPrevSlide: 'पिछला संदेश',
      profNextSlide: 'अगला संदेश',
      introKicker: 'एनएसएस जीईसी गोड्डा परिचय',
      introHeading: 'सामुदायिक सेवा के माध्यम से शिक्षा',
      introBody:
        'राष्ट्रीय सेवा योजना (NSS) भारत सरकार के युवा मामले और खेल मंत्रालय की एक केंद्रीय क्षेत्र की योजना है, जो महाविद्यालय के विद्यार्थियों को सतत सामुदायिक सेवा के माध्यम से व्यक्तित्व विकास और नागरिक उत्तरदायित्व का अवसर प्रदान करती है।',
      learnMoreNss: 'इकाई परिचय पढ़ें',
      missionKicker: 'मार्गदर्शक दर्शन',
      missionHeadline: 'मैं नहीं, बल्कि आप',
      missionSubheadline:
        'गोड्डा जिले में निःस्वार्थ नागरिक कर्तव्य, परिसर नेतृत्व और सतत जमीनी सामुदायिक सेवा का संकल्प।',
      featuredActivities: 'प्रमुख गतिविधियाँ',
      viewAllActivities: 'सभी गतिविधियाँ देखें',
      upcomingEvents: 'आगामी कार्यक्रम',
      viewAllEvents: 'कार्यक्रम कैलेंडर देखें',
      blogHeading: 'लेख एवं सेवा कथाएँ',
      viewAllBlog: 'सभी लेख पढ़ें',
      noBlogYet: 'इकाई प्रशासन द्वारा प्रकाशित होने पर ब्लॉग लेख यहाँ दिखाई देंगे।',
      impactStoriesHeading: 'स्वयंसेवक प्रभाव एवं सम्मान',
      storePreviewHeading: 'आधिकारिक एनएसएस मर्चेंडाइज',
      viewStore: 'स्टोर देखें',
      noStoreYet: 'प्रशासन द्वारा सूचीबद्ध किए जाने पर आधिकारिक मर्चेंडाइज यहाँ उपलब्ध होंगे।',
      featuredGallery: 'गतिविधि गैलरी',
      viewGallery: 'पूरी गैलरी देखें',
      latestNotices: 'नवीनतम सूचनाएँ एवं परिपत्र',
      viewAllNotices: 'सभी सूचनाएँ',
      achievementsHeading: 'पुरस्कार एवं सम्मान',
      viewAllAchievements: 'सभी उपलब्धियाँ',
      ctaHeadline: 'समाज सेवा और सामुदायिक उत्थान के प्रति समर्पित।',
      ctaBody:
        'राजकीय अभियंत्रण महाविद्यालय गोड्डा की एनएसएस इकाई द्वारा संचालित साक्षरता, पर्यावरण संरक्षण, जन-स्वास्थ्य और ग्रामीण विकास गतिविधियों को देखें।',
      ctaButton: 'कार्यक्रम देखें',
      noActivitiesYet: 'अभी कोई प्रकाशित गतिविधि रिपोर्ट उपलब्ध नहीं है।',
      noEventsYet: 'वर्तमान में कोई आगामी कार्यक्रम निर्धारित नहीं है।',
      noNoticesYet: 'अभी कोई सक्रिय सूचना या परिपत्र प्रकाशित नहीं है।',
      noGalleryYet: 'प्रशासन द्वारा प्रकाशित किए जाने पर गैलरी एल्बम यहाँ दिखाई देंगे।',
      noAchievementsYet: 'प्रकाशित होने पर सत्यापित उपलब्धियाँ यहाँ दिखाई देंगी।',
    },
    aboutNss: {
      pageTitle: 'राष्ट्रीय सेवा योजना (एनएसएस) का परिचय',
      pageSubtitle: 'युवा मामले एवं खेल मंत्रालय, भारत सरकार के अंतर्गत एक राष्ट्रव्यापी युवा विकास कार्यक्रम।',
      introTitle: 'एनएसएस का परिचय',
      introText:
        'राष्ट्रीय सेवा योजना (एनएसएस) विश्वविद्यालयों और तकनीकी संस्थानों के विद्यार्थियों को अपनी शैक्षणिक पढ़ाई के साथ-साथ राष्ट्र-निर्माण और समाज कल्याण की गतिविधियों में भाग लेने का संगठित अवसर प्रदान करती है।',
      historyTitle: 'ऐतिहासिक पृष्ठभूमि',
      historyText:
        '24 सितंबर 1969 को महात्मा गांधी की जन्म शताब्दी वर्ष के अवसर पर 37 विश्वविद्यालयों में एनएसएस की शुरुआत की गई। इसका उद्देश्य उच्च शिक्षा को सामुदायिक सेवा से जोड़ना था।',
      objectivesTitle: 'एनएसएस के मुख्य उद्देश्य',
      objectives: [
        'उस समुदाय को समझना जिसमें विद्यार्थी कार्य करते हैं और समुदाय के संदर्भ में स्वयं को समझना।',
        'समुदाय की आवश्यकताओं और समस्याओं की पहचान करना तथा समाधान प्रक्रिया में भागीदारी करना।',
        'युवाओं में सामाजिक और नागरिक उत्तरदायित्व की भावना विकसित करना।',
        'व्यक्तिगत और सामुदायिक समस्याओं के व्यावहारिक समाधान खोजने में तकनीकी ज्ञान का उपयोग करना।',
        'सामूहिक जीवन, नेतृत्व और जिम्मेदारियों के साझा निर्वहन की क्षमता विकसित करना।',
        'लोकतांत्रिक दृष्टिकोण, राष्ट्रीय एकता और सामुदायिक भागीदारी का कौशल अर्जित करना।',
      ],
      mottoTitle: 'आदर्श वाक्य: मैं नहीं, बल्कि आप',
      mottoText:
        'एनएसएस का आदर्श वाक्य "मैं नहीं, बल्कि आप" लोकतांत्रिक जीवन के सार और निःस्वार्थ सेवा की भावना को दर्शाता है। यह प्रत्येक स्वयंसेवक को दूसरों के दृष्टिकोण का सम्मान करने और सह-अस्तित्व की प्रेरणा देता है।',
      symbolTitle: 'एनएसएस प्रतीक चिन्ह का महत्व',
      symbolText:
        'एनएसएस बैज ओडिशा के कोणार्क सूर्य मंदिर के विशाल रथ चक्र से प्रेरित है। इसकी आठ तीलियाँ दिन के 24 घंटों का प्रतीक हैं, जो निरंतर राष्ट्र सेवा की तत्परता को दर्शाती हैं। लाल रंग युवा ऊर्जा तथा गहरा नीला रंग ब्रह्मांड और मानव कल्याण के प्रति समर्पण का प्रतीक है।',
      visionTitle: 'दृष्टिकोण (Vision)',
      visionText: 'समावेशी सामुदायिक विकास के प्रति समर्पित, अनुशासित और संवेदनशील विद्यार्थी नागरिकों का निर्माण करना।',
      missionTitle: 'लक्ष्य (Mission)',
      missionText: 'विद्यार्थी ऊर्जा को सामुदायिक संपर्क, जन-स्वास्थ्य, पर्यावरण संरक्षण और नागरिक जागरूकता में दिशा देना।',
      pillarsTitle: 'एनएसएस सहभागिता के चार स्तंभ',
      pillars: [
        { title: 'सामाजिक उत्तरदायित्व', desc: 'स्वास्थ्य, स्वच्छता और नागरिक कल्याण अभियानों में सक्रिय भागीदारी।' },
        { title: 'सामुदायिक सेवा', desc: 'परिसर और गोद लिए गए गाँवों में वास्तविक आवश्यकताओं पर आधारित सेवा कार्य।' },
        { title: 'युवा सशक्तिकरण', desc: 'नेतृत्व, टीम वर्क, संवाद और आयोजन कौशल का विकास।' },
        { title: 'राष्ट्र निर्माण', desc: 'संवैधानिक मूल्यों, सद्भाव और सतत विकास को सुदृढ़ करना।' },
      ],
    },
    aboutUnit: {
      pageTitle: 'एनएसएस जीईसी गोड्डा के बारे में',
      pageSubtitle: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा, झारखंड की आधिकारिक छात्र सेवा इकाई।',
      defaultIntro:
        'राजकीय अभियंत्रण महाविद्यालय गोड्डा की एनएसएस इकाई अभियांत्रिकी विद्यार्थियों को गोड्डा जिले और आसपास के क्षेत्रों में सामुदायिक संपर्क, परिसर स्वच्छता, स्वास्थ्य जागरूकता और समाज सेवा से जोड़ती है।',
      defaultVision:
        'जीईसी गोड्डा में ऐसे सामाजिक रूप से उत्तरदायी अभियंताओं का विकास करना जो तकनीकी अनुशासन और संवेदनशीलता से समाज के उत्थान में योगदान दें।',
      defaultMission:
        'स्थानीय संस्थानों और समुदाय के सहयोग से नियमित सेवा गतिविधियाँ, विशेष शिविर, रक्तदान जागरूकता अभियान और शैक्षणिक संपर्क कार्यक्रम आयोजित करना।',
      objectivesTitle: 'इकाई के उद्देश्य',
      objectivesList: [
        'जीईसी गोड्डा के सभी विभागों के विद्यार्थियों की सक्रिय भागीदारी सुनिश्चित करना।',
        'सत्यापित सामाजिक प्रभाव के लिए जिला स्वास्थ्य, वन और शिक्षा विभागों के साथ समन्वय करना।',
        'पारदर्शी स्वयंसेवक अभिलेख, उपस्थिति और सत्यापन योग्य प्रमाणपत्र बनाए रखना।',
        'नागरिक जागरूकता, डिजिटल साक्षरता, पर्यावरण संरक्षण और सड़क सुरक्षा को बढ़ावा देना।',
      ],
      focusAreasTitle: 'सामुदायिक एवं संस्थागत सहभागिता',
      focusAreas: [
        { title: 'सामुदायिक सहभागिता', desc: 'विद्यार्थियों को स्थानीय गाँवों और विद्यालयों से जोड़ने वाले कार्यक्रम।' },
        { title: 'सामाजिक जागरूकता अभियान', desc: 'स्वास्थ्य, मतदाता जागरूकता, सड़क सुरक्षा और स्वच्छता पर अभियान।' },
        { title: 'छात्र भागीदारी', desc: 'विभाग-वार नामांकन, नेतृत्व दायित्व और समन्वय।' },
        { title: 'संस्थागत सहयोग', desc: 'महाविद्यालय प्रशासन, चिकित्सा दलों और जिला अधिकारियों के साथ संयुक्त प्रयास।' },
      ],
      institutionalNote:
        'इकाई के आंकड़े, स्थापना विवरण और अधिकारी निर्देशिका केवल सत्यापित प्रशासनिक अद्यतनों के माध्यम से ही प्रकाशित किए जाते हैं।',
    },
    team: {
      pageTitle: 'हमारी टीम एवं नेतृत्व',
      pageSubtitle: 'कार्यक्रम समन्वयक, कार्यक्रम अधिकारी, छात्र पदाधिकारी और सक्रिय स्वयंसेवक।',
      allCategories: 'सभी श्रेणियाँ',
      emptyState: 'अभी तक कोई टीम प्रोफ़ाइल प्रकाशित नहीं की गई है। प्रशासनिक डैशबोर्ड से सत्यापित प्रोफ़ाइल जोड़ी जा सकती हैं।',
    },
    activities: {
      pageTitle: 'गतिविधियाँ एवं सेवा प्रतिवेदन',
      pageSubtitle: 'एनएसएस जीईसी गोड्डा द्वारा आयोजित सामुदायिक सेवा अभियान और विशेष पहल।',
      searchPlaceholder: 'शीर्षक या स्थान से गतिविधियाँ खोजें...',
      allCategories: 'सभी श्रेणियाँ',
      participants: 'प्रतिभागी',
      venue: 'स्थान',
      viewDetails: 'विवरण देखें',
      loadMore: 'और गतिविधियाँ देखें',
      emptyState: 'वर्तमान फ़िल्टर के अनुसार कोई प्रकाशित गतिविधि नहीं मिली।',
      backToList: 'गतिविधियों पर वापस जाएँ',
      organisingTeam: 'आयोजन दल',
      downloadReport: 'प्रतिवेदन डाउनलोड करें',
    },
    events: {
      pageTitle: 'कार्यक्रम एवं अनुसूची',
      pageSubtitle: 'आगामी एनएसएस कार्यक्रमों की समय-सारणी, शिविर विवरण और पूर्ण हुए कार्यक्रमों के प्रतिवेदन देखें।',
      upcoming: 'आगामी',
      ongoing: 'चल रहे',
      completed: 'पूर्ण',
      allEvents: 'सभी कार्यक्रम',
      openNotice: 'अनुसूची सक्रिय · इकाई कार्यालय से संपर्क करें',
      registrationClosed: 'अनुसूची बंद',
      venue: 'स्थान',
      deadline: 'अंतिम तिथि',
      capacity: 'क्षमता',
      eligibility: 'पात्रता',
      instructions: 'प्रतिभागियों के लिए निर्देश',
      calendarView: 'कैलेंडर दृश्य',
      listView: 'सूची दृश्य',
      emptyState: 'इस श्रेणी में कोई कार्यक्रम उपलब्ध नहीं है।',
    },
    gallery: {
      pageTitle: 'डिजिटल गैलरी',
      pageSubtitle: 'एनएसएस जीईसी गोड्डा अभियानों और शिविरों के सत्यापित छायाचित्र और वीडियो।',
      searchPlaceholder: 'एल्बम या विवरण खोजें...',
      allCategories: 'सभी श्रेणियाँ',
      photosTab: 'फ़ोटो एल्बम',
      videosTab: 'वीडियो',
      albumsTitle: 'एल्बम',
      emptyState: 'इस श्रेणी में कोई प्रकाशित मीडिया उपलब्ध नहीं है।',
      backToAlbums: 'एल्बम पर वापस जाएँ',
    },
    achievements: {
      pageTitle: 'उपलब्धियाँ एवं सम्मान',
      pageSubtitle: 'संस्थागत सम्मान, एनएसएस पुरस्कार और स्वयंसेवक उपलब्धियाँ।',
      recipient: 'प्राप्तकर्ता',
      associatedEvent: 'संबद्ध कार्यक्रम',
      emptyState: 'अभी तक कोई उपलब्धि प्रकाशित नहीं की गई है।',
    },
    notices: {
      pageTitle: 'डिजिटल सूचना पट्ट',
      pageSubtitle: 'आधिकारिक परिपत्र, स्वयंसेवक निर्देश और कार्यक्रम घोषणाएँ।',
      searchPlaceholder: 'सूचनाएँ और परिपत्र खोजें...',
      allCategories: 'सभी सूचनाएँ',
      pinnedLabel: 'महत्वपूर्ण पिन',
      downloadPdf: 'दस्तावेज़ डाउनलोड करें',
      emptyState: 'आपकी खोज के अनुसार कोई सूचना नहीं मिली।',
    },
    updates: {
      pageTitle: 'नवीनतम अपडेट संग्रह',
      pageSubtitle: 'एनएसएस जीईसी गोड्डा की सत्यापित घोषणाएँ और आगामी कार्यक्रम देखें।',
      searchPlaceholder: 'शीर्षक, विवरण या स्थान से अपडेट खोजें...',
      emptyState: 'चयनित फ़िल्टर के अनुसार कोई अपडेट नहीं मिला।',
      openLink: 'दस्तावेज़ / लिंक खोलें',
      includeExpiredLabel: 'समाप्त हो चुकी सूचनाएँ भी दिखाएँ',
    },
    myHours: {
      pageTitle: 'एनएसएस सेवा घंटे',
      pageSubtitle:
        'अपनी आधिकारिक विशिष्ट स्वयंसेवक आईडी (Unique Volunteer ID) दर्ज करके अपने सत्यापित एनएसएस जीईसी गोड्डा सेवा घंटे देखें।',
      staffNoticeTitle: 'प्रशासनिक खाता लॉगिन',
      staffNoticeBody:
        'आप स्टाफ खाते से लॉगिन हैं। उपस्थिति दर्ज करने, सेवा घंटे स्वीकृत करने और विवरण निर्यात करने के लिए एडमिन कंसोल का उपयोग करें।',
      openAdminConsole: 'सेवा घंटे कंसोल खोलें',
      officeRecordsTitle: 'अधिकारी-प्रबंधित सेवा घंटे एवं आधिकारिक विवरण',
      officeRecordsBody:
        'नियमित गतिविधियों और विशेष शिविरों के एनएसएस सेवा घंटे अधिकृत एनएसएस कार्यक्रम अधिकारियों द्वारा दर्ज एवं सत्यापित किए जाते हैं। अपना रिकॉर्ड देखने के लिए अपनी विशिष्ट स्वयंसेवक आईडी दर्ज करें।',
      verifyCardDesc: 'अद्वितीय प्रमाणपत्र आईडी का उपयोग करके एनएसएस जीईसी गोड्डा प्रमाणपत्र की प्रामाणिकता जाँचें।',
      contactCardDesc: 'आधिकारिक सेवा घंटे विवरण प्राप्त करने के लिए एनएसएस इकाई कार्यालय से संपर्क करें।',
      eventsCardDesc: 'आगामी एनएसएस कार्यक्रमों, शिविर अनुसूची और पूर्ण सेवा प्रतिवेदनों को देखें।',
      targetConfiguredTitle: 'इकाई निर्धारित लक्ष्य एवं माइलस्टोन',
      privacyNote:
        'गोपनीयता सुरक्षा सक्रिय — सार्वजनिक सेवा घंटे जांच में कभी भी व्यक्तिगत ईमेल, मोबाइल नंबर, पता या पंजीकरण संख्या प्रदर्शित नहीं की जाती है।',
      modalTitle: 'अपने एनएसएस सेवा घंटे देखें',
      modalSubtitle:
        'एनएसएस जीईसी गोड्डा द्वारा जारी अपनी विशिष्ट स्वयंसेवक आईडी दर्ज करें और सेवा घंटे देखने के लिए Enter दबाएँ।',
      idInputLabel: 'विशिष्ट एनएसएस स्वयंसेवक आईडी',
      idInputPlaceholder: 'जैसे NSS-GECG-2026-0001',
      enterButton: 'घंटे देखें',
      checking: 'रिकॉर्ड जाँचा जा रहा है...',
      invalidIdError: 'कृपया सही विशिष्ट स्वयंसेवक आईडी दर्ज करें (जैसे NSS-GECG-2026-0001)।',
      notFoundError: 'इस स्वयंसेवक आईडी के लिए कोई सत्यापित सेवा घंटे रिकॉर्ड नहीं मिला। यदि आपकी आईडी अभी सिंक नहीं हुई है तो कार्यक्रम अधिकारी से संपर्क करें।',
      enterIdTrigger: 'विशिष्ट स्वयंसेवक आईडी दर्ज करें',
      checkAnotherId: 'अन्य आईडी जाँचें',
      summaryApproved: 'कुल स्वीकृत घंटे',
      summaryEventHours: 'स्वीकृत कार्यक्रम घंटे',
      summaryAdjustments: 'पूर्व / विशेष शिविर समायोजन',
      summaryPending: 'अधिकारी स्वीकृति लंबित',
      eventsParticipated: 'स्वीकृत कार्यक्रम',
      lastUpdatedLabel: 'अंतिम अद्यतन',
      downloadPdf: 'विवरण डाउनलोड करें (PDF)',
      yearlyBreakdown: 'वार्षिक सेवा विवरण',
      monthlyBreakdown: 'हालिया मासिक विवरण',
      historyTitle: 'कार्यक्रम-वार सेवा घंटे इतिहास',
      filterAllYears: 'सभी वर्ष',
      filterAllCategories: 'सभी श्रेणियाँ',
      filterAllStatuses: 'सभी स्थितियाँ',
      resetFilters: 'फ़िल्टर रीसेट करें',
      pendingNote: 'सत्यापन लंबित प्रविष्टियाँ अधिकारी की पुष्टि होने तक आपके कुल स्वीकृत घंटों में नहीं जोड़ी जाती हैं।',
      noRecordsInFilter: 'चयनित फ़िल्टर के अनुसार कोई सेवा घंटे प्रविष्टि नहीं मिली।',
      batchSemesterLabel: 'बैच / सेमेस्टर',
      departmentLabel: 'विभाग',
      statusLabel: 'सदस्यता स्थिति',
      volunteerIdLabel: 'स्वयंसेवक आईडी',
    },
    verify: {
      pageTitle: 'प्रमाणपत्र सत्यापन पोर्टल',
      pageSubtitle: 'एनएसएस राजकीय अभियंत्रण महाविद्यालय गोड्डा द्वारा जारी किसी भी प्रमाणपत्र की प्रामाणिकता जाँचें।',
      inputLabel: 'प्रमाणपत्र आईडी',
      inputPlaceholder: 'प्रमाणपत्र आईडी दर्ज करें (जैसे CERT-GECG-2026-0001)',
      verifyButton: 'सत्यापन करें',
      searching: 'आधिकारिक डेटाबेस की जाँच हो रही है...',
      validStatus: 'प्रामाणिक प्रमाणपत्र',
      revokedStatus: 'निरस्त प्रमाणपत्र',
      notFoundTitle: 'प्रमाणपत्र अभिलेख नहीं मिला',
      notFoundBody: 'आधिकारिक डेटाबेस में इस पहचान संख्या का कोई प्रमाणपत्र नहीं मिला।',
      certificateId: 'प्रमाणपत्र आईडी',
      recipientName: 'प्राप्तकर्ता का नाम',
      certificateType: 'प्रमाणपत्र का प्रकार',
      eventName: 'कार्यक्रम / आयोजन',
      issueDate: 'जारी करने की तिथि',
      issuingOrg: 'जारीकर्ता संस्था',
      revokedReason: 'निरस्तीकरण कारण',
      privacyNotice: 'गोपनीयता के लिए सत्यापन पृष्ठ केवल प्रमाणपत्र की प्रामाणिक जानकारी प्रदर्शित करता है।',
    },
    blood: {
      pageTitle: 'रक्तदान पहल',
      pageSubtitle: 'स्वैच्छिक रक्तदान जागरूकता, शिविर विवरण और गोपनीय रक्तदाता संकल्प पंजीकरण।',
      awarenessTitle: 'स्वैच्छिक रक्तदान क्यों आवश्यक है',
      awarenessBody:
        'रक्तदान आपातकालीन स्थितियों और चिकित्सा उपचार में जीवन बचाने का अमूल्य माध्यम है। एनएसएस जीईसी गोड्डा लाइसेंस प्राप्त ब्लड बैंकों के सहयोग से जागरूकता एवं स्वैच्छिक रक्तदान शिविर आयोजित करता है।',
      benefitsTitle: 'सामुदायिक प्रभाव एवं उत्तरदायित्व',
      benefits: [
        'गोड्डा और आसपास के जिलों में आपातकालीन रक्त भंडार को सहयोग।',
        'स्वस्थ युवाओं में सुरक्षित और नियमित स्वैच्छिक रक्तदान को प्रोत्साहन।',
        'अधिकृत चिकित्सा टीम द्वारा पूर्व-जाँच एवं सुरक्षित प्रक्रिया।',
      ],
      disclaimerTitle: 'महत्वपूर्ण चिकित्सा पात्रता अस्वीकरण',
      disclaimerBody:
        'यह फ़ॉर्म भरना संपर्क किए जाने की स्वैच्छिक सहमति है और यह चिकित्सा पात्रता की पुष्टि नहीं है। रक्तदान के लिए अंतिम पात्रता की जाँच शिविर या ब्लड बैंक में योग्य चिकित्सकों द्वारा की जाती है।',
      formTitle: 'गोपनीय रक्तदाता संकल्प पंजीकरण',
      name: 'पूरा नाम',
      age: 'आयु (18–65)',
      bloodGroup: 'रक्त समूह',
      contactNumber: 'संपर्क नंबर',
      email: 'ईमेल पता',
      location: 'वर्तमान स्थान / छात्रावास',
      availability: 'उपलब्धता',
      consentLabel: 'मैं रक्तदान शिविरों या आवश्यक संपर्क हेतु अधिकृत एनएसएस समन्वयकों द्वारा संपर्क किए जाने की सहमति देता/देती हूँ।',
      medicalAckLabel: 'मैं समझता/समझती हूँ कि यह पंजीकरण चिकित्सा स्वीकृति नहीं है और अंतिम जाँच योग्य चिकित्सा पेशेवरों द्वारा की जाएगी।',
      submitButton: 'गोपनीय रक्तदाता संकल्प जमा करें',
      successMessage: 'धन्यवाद। आपका गोपनीय संकल्प सुरक्षित रूप से दर्ज कर लिया गया है। रक्तदाता विवरण सार्वजनिक रूप से प्रदर्शित नहीं किए जाते।',
      upcomingCampsTitle: 'आगामी रक्तदान शिविर',
      previousCampsTitle: 'पिछले रक्तदान शिविर',
    },
    contact: {
      pageTitle: 'संपर्क — एनएसएस जीईसी गोड्डा',
      pageSubtitle: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा की राष्ट्रीय सेवा योजना इकाई से संपर्क करें।',
      institutionCardTitle: 'संस्थागत विवरण',
      addressLabel: 'पता',
      emailLabel: 'आधिकारिक ईमेल',
      phoneLabel: 'संपर्क नंबर',
      hoursLabel: 'कार्यालय समय',
      toBeConfirmed: 'इकाई प्रशासन द्वारा अद्यतन किया जाएगा',
      formTitle: 'संदेश भेजें',
      name: 'आपका नाम',
      email: 'ईमेल पता',
      subject: 'विषय',
      message: 'संदेश',
      sendButton: 'संदेश भेजें',
      sentSuccess: 'आपका संदेश एनएसएस जीईसी गोड्डा प्रशासन तक सफलतापूर्वक पहुँच गया है।',
      mapTitle: 'परिसर मानचित्र — चतरा, पोड़ैयाहाट, गोड्डा',
      openInMaps: 'Google Maps में खोलें',
    },
    footer: {
      quickLinks: 'त्वरित लिंक',
      portalLinks: 'पोर्टल एवं सेवाएँ',
      contactInfo: 'संपर्क जानकारी',
      privacyPolicy: 'गोपनीयता नीति',
      termsConditions: 'नियम एवं शर्तें',
      copyright: '© 2026 एनएसएस राजकीय अभियंत्रण महाविद्यालय गोड्डा। सर्वाधिकार सुरक्षित।',
      campusLocation: 'परिसर स्थान',
      getDirections: 'दिशा-निर्देश प्राप्त करें',
      openInMaps: 'Google Maps में खोलें',
      essentialLinks: 'आवश्यक लिंक',
      followUs: 'हमसे जुड़ें',
      whatsappOnly: 'केवल व्हाट्सएप',
    },
    common: {
      loading: 'लोड हो रहा है...',
      error: 'प्रक्रिया पूर्ण नहीं हो सकी। कृपया पुनः प्रयास करें।',
      save: 'सहेजें',
      cancel: 'रद्द करें',
      delete: 'हटाएँ',
      edit: 'संपादित करें',
      publish: 'प्रकाशित करें',
      unpublish: 'अप्रकाशित करें',
      search: 'खोजें',
      filter: 'फ़िल्टर',
      close: 'बंद करें',
      download: 'डाउनलोड करें',
      exportCsv: 'CSV निर्यात करें',
      status: 'स्थिति',
      date: 'तिथि',
      actions: 'कार्य',
      noData: 'कोई अभिलेख उपलब्ध नहीं है।',
      readMore: 'और पढ़ें',
    },
    aboutHub: {
      pageTitle: 'एनएसएस जीईसी गोड्डा परिचय',
      pageSubtitle: 'राष्ट्रीय सेवा योजना के सिद्धांत, जीईसी गोड्डा इकाई का कार्यक्षेत्र और सत्यापित नेतृत्व टीम।',
      unitTab: 'जीईसी गोड्डा इकाई',
      nssTab: 'एनएसएस के बारे में',
      teamTab: 'नेतृत्व एवं टीम',
    },
    communityHub: {
      pageTitle: 'समुदाय एवं सेवा सहभागिता केंद्र',
      pageSubtitle: 'एनएसएस जीईसी गोड्डा के सामुदायिक कार्यक्रम देखें या स्वैच्छिक रक्तदान पहल का समर्थन करें।',
      portalCardTitle: 'कार्यक्रम एवं शिविर अनुसूची',
      portalCardDesc: 'आगामी एनएसएस कार्यक्रम, विशेष शिविर समय-सारणी, स्थान और सेवा प्रतिवेदन देखें।',
      bloodCardTitle: 'रक्तदान प्रकोष्ठ',
      bloodCardDesc: 'रक्तदाता दिशानिर्देश पढ़ें, आगामी शिविर देखें और गोपनीय संकल्प दर्ज करें।',
      outreachTitle: 'परिसर एवं ग्राम संपर्क',
      outreachBody: 'एनएसएस जीईसी गोड्डा अभियांत्रिकी विद्यार्थियों को गोड्डा जिले के विद्यालयों, स्वास्थ्य केंद्रों और ग्राम समुदायों से जोड़ता है।',
      exploreActivities: 'सेवा गतिविधियाँ देखें',
    },
    resourcesHub: {
      pageTitle: 'संसाधन एवं सूचना केंद्र',
      pageSubtitle: 'आधिकारिक परिपत्र, संस्थागत लेख, सामान्य प्रश्न, मीडिया संग्रह और प्रमाणपत्र सत्यापन।',
      noticesTitle: 'सूचनाएँ एवं परिपत्र',
      noticesDesc: 'आधिकारिक इकाई निर्देश, विशेष शिविर कार्यक्रम और डाउनलोड योग्य दस्तावेज।',
      blogTitle: 'ब्लॉग एवं सेवा कथाएँ',
      blogDesc: 'स्वयंसेवक अनुभव, सामुदायिक संपर्क रिपोर्ट और विचार लेख।',
      faqsTitle: 'सामान्यतः पूछे जाने वाले प्रश्न',
      faqsDesc: 'एनएसएस नामांकन, 120-घंटे सेवा मानक, प्रमाणपत्र और मर्चेंडाइज ऑर्डर पर त्वरित उत्तर।',
      galleryTitle: 'डिजिटल गैलरी',
      galleryDesc: 'वृक्षारोपण, शिविर और सामुदायिक अभियानों के छायाचित्र एवं वीडियो।',
      verifyTitle: 'प्रमाणपत्र सत्यापित करें',
      verifyDesc: 'अद्वितीय प्रमाणपत्र आईडी से किसी भी आधिकारिक एनएसएस जीईसी गोड्डा प्रमाणपत्र की जाँच करें।',
    },
    blog: {
      pageTitle: 'एनएसएस लेख एवं अनुभव कथाएँ',
      pageSubtitle: 'एनएसएस राजकीय अभियंत्रण महाविद्यालय गोड्डा से जमीनी रिपोर्ट और छात्र विचार।',
      searchPlaceholder: 'शीर्षक, लेखक या विषय से लेख खोजें...',
      allCategories: 'सभी विषय',
      featuredLabel: 'विशेष लेख',
      minRead: 'मिनट पठन',
      publishedOn: 'प्रकाशित',
      byAuthor: 'लेखक',
      backToBlog: 'सभी लेखों पर वापस जाएँ',
      emptyState: 'आपके फ़िल्टर के अनुसार कोई लेख नहीं मिला।',
      relatedPosts: 'अन्य इकाई लेख',
    },
    faqs: {
      pageTitle: 'सामान्यतः पूछे जाने वाले प्रश्न (FAQ)',
      pageSubtitle: 'एनएसएस सदस्यता, उपस्थिति घंटे, प्रमाणपत्र और मर्चेंडाइज ऑर्डर से जुड़े स्पष्ट उत्तर।',
      searchPlaceholder: 'प्रश्न खोजें...',
      allCategories: 'सभी श्रेणियाँ',
      emptyState: 'इस श्रेणी में कोई प्रकाशित प्रश्न नहीं मिला।',
      stillHaveQuestions: 'क्या आपको एनएसएस कार्यालय से अतिरिक्त जानकारी चाहिए?',
      contactSupport: 'इकाई कार्यालय से संपर्क करें',
    },
    store: {
      pageTitle: 'आधिकारिक एनएसएस जीईसी गोड्डा मर्चेंडाइज',
      pageSubtitle: 'छात्र कल्याण और सेवा पहलों का समर्थन करने वाले आधिकारिक परिधान, बैज एवं किट।',
      searchPlaceholder: 'नाम या श्रेणी से उत्पाद खोजें...',
      allCategories: 'सभी उत्पाद',
      inStock: 'उपलब्ध',
      outOfStock: 'स्टॉक समाप्त',
      addToCart: 'कार्ट में जोड़ें',
      addedToCart: 'कार्ट में जोड़ा गया',
      sizeLabel: 'आकार (Size) चुनें',
      colorLabel: 'रंग चुनें',
      quantityLabel: 'मात्रा',
      cartTitle: 'आपका शॉपिंग बैग',
      emptyCartTitle: 'आपका कार्ट खाली है',
      emptyCartBody: 'आधिकारिक एनएसएस जीईसी गोड्डा टी-शर्ट, बैज और किट देखने के लिए स्टोर ब्राउज़ करें।',
      browseStore: 'मर्चेंडाइज देखें',
      viewCart: 'कार्ट देखें',
      checkout: 'चेकआउट करें',
      subtotal: 'उप-योग',
      shipping: 'शिपिंग शुल्क',
      freeShipping: 'निःशुल्क',
      total: 'कुल देय राशि',
      codAvailable: 'कैश ऑन डिलीवरी उपलब्ध',
      testModeBanner: 'सैंडबॉक्स टेस्ट चेकआउट सक्रिय — परीक्षण भुगतान केवल टेस्ट ऑर्डर के रूप में दर्ज होते हैं और कोई वास्तविक राशि नहीं कटती।',
      placeOrder: 'ऑर्डर की पुष्टि करें',
      payOnline: 'ऑनलाइन भुगतान (Razorpay)',
      payCod: 'कैश ऑन डिलीवरी (COD)',
      simulateSuccessPayment: 'सफल टेस्ट भुगतान का अनुकरण करें',
      simulateFailedPayment: 'असफल भुगतान का अनुकरण करें',
      orderTrackingTitle: 'अपना ऑर्डर ट्रैक करें',
      orderTrackingSubtitle: 'अपने ऑर्डर नंबर से पुष्टि, भुगतान और डिस्पैच स्थिति की जाँच करें।',
      orderNumberPlaceholder: 'ऑर्डर नंबर दर्ज करें (जैसे NSS-ORD-2026-...)',
      trackOrderButton: 'ऑर्डर ट्रैक करें',
      orderNotFound: 'इस ऑर्डर नंबर से संबंधित कोई ऑर्डर नहीं मिला।',
      orderConfirmedTitle: 'ऑर्डर सफलतापूर्वक दर्ज हो गया',
      orderConfirmedNote: 'स्थिति की जाँच करने के लिए अपना ऑर्डर नंबर सुरक्षित रखें।',
      backToStore: 'मर्चेंडाइज स्टोर पर वापस जाएँ',
      emptyState: 'इस श्रेणी में अभी कोई मर्चेंडाइज उत्पाद सूचीबद्ध नहीं है।',
      customerName: 'प्राप्तकर्ता का पूरा नाम',
      customerEmail: 'ईमेल पता',
      customerPhone: '10 अंकों का मोबाइल नंबर',
      addressLine: 'छात्रावास / पूरा वितरण पता',
      city: 'शहर / कस्बा',
      state: 'राज्य',
      pinCode: '6 अंकों का पिन कोड',
      orderNotes: 'वितरण निर्देश (वैकल्पिक)',
      paymentMethodTitle: 'भुगतान का माध्यम',
      tabShopProducts: 'उत्पाद देखें',
      tabMyCart: 'मेरा कार्ट',
      tabTrackOrder: 'ऑर्डर ट्रैक करें',
      proceedToCheckout: 'चेकआउट पर जाएँ',
    },
  },
};
