import type { Language } from '../types/nss';

export interface TranslationDictionary {
  brand: {
    shortTitle: string;
    fullTitle: string;
    collegeName: string;
    motto: string;
    tagline: string;
    footerStatement: string;
    logoPlaceholderNote: string;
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
    gallery: string;
    bloodDonation: string;
    resources: string;
    notices: string;
    achievements: string;
    verifyCertificate: string;
    contact: string;
    joinNss: string;
    volunteerPortal: string;
    adminDashboard: string;
    signIn: string;
    signOut: string;
  };
  hero: {
    kicker: string;
    titleLine1: string;
    titleLine2: string;
    mottoLabel: string;
    subtitle: string;
    exploreCta: string;
    joinCta: string;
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
    introKicker: string;
    introHeading: string;
    introBody: string;
    learnMoreNss: string;
    featuredActivities: string;
    viewAllActivities: string;
    upcomingEvents: string;
    viewAllEvents: string;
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
    registerNow: string;
    registered: string;
    cancelRegistration: string;
    registrationClosed: string;
    signInToRegister: string;
    venue: string;
    deadline: string;
    capacity: string;
    eligibility: string;
    instructions: string;
    calendarView: string;
    listView: string;
    emptyState: string;
    registrationSuccess: string;
    cancelSuccess: string;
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
  register: {
    pageTitle: string;
    pageSubtitle: string;
    formSectionTitle: string;
    trackSectionTitle: string;
    trackPlaceholder: string;
    trackButton: string;
    trackNotFound: string;
    fullName: string;
    studentRegNo: string;
    rollNo: string;
    department: string;
    semester: string;
    academicBatch: string;
    mobile: string;
    email: string;
    address: string;
    areasOfInterest: string;
    previousExperience: string;
    motivation: string;
    profilePictureUrl: string;
    consentText: string;
    submitButton: string;
    submitting: string;
    successTitle: string;
    successRefLabel: string;
    successInstruction: string;
  };
  portal: {
    pageTitle: string;
    signInPromptTitle: string;
    signInPromptBody: string;
    signInWithGoogle: string;
    welcomePrefix: string;
    volunteerIdLabel: string;
    membershipStatus: string;
    profileCompletion: string;
    pendingApprovalTitle: string;
    pendingApprovalBody: string;
    tabs: {
      overview: string;
      profile: string;
      events: string;
      attendance: string;
      certificates: string;
      notifications: string;
    };
    editProfileTitle: string;
    saveProfile: string;
    profileSaved: string;
    downloadCertificate: string;
    totalHours: string;
    eventsAttended: string;
    certificatesEarned: string;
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
}

export const DICTIONARY: Record<Language, TranslationDictionary> = {
  en: {
    brand: {
      shortTitle: 'NSS GEC Godda',
      fullTitle: 'National Service Scheme — GEC Godda',
      collegeName: 'Government Engineering College Godda, Jharkhand',
      motto: 'NOT ME, BUT YOU',
      tagline: 'Empowering Youth, Serving Society.',
      footerStatement: 'Serving Society, Empowering Youth, Building a Better Nation.',
      logoPlaceholderNote: 'Official NSS Emblem Pending Upload in Admin Settings',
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
      gallery: 'Gallery',
      bloodDonation: 'Blood Donation',
      resources: 'Updates',
      notices: 'Notices',
      achievements: 'Achievements',
      verifyCertificate: 'Verify Certificate',
      contact: 'Contact',
      joinNss: 'Join NSS',
      volunteerPortal: 'Volunteer Portal',
      adminDashboard: 'Admin Console',
      signIn: 'Volunteer Login',
      signOut: 'Sign Out',
    },
    hero: {
      kicker: 'Government Engineering College Godda · Jharkhand, India',
      titleLine1: 'National Service Scheme',
      titleLine2: 'Government Engineering College Godda',
      mottoLabel: 'NOT ME, BUT YOU',
      subtitle:
        'Empowering youth through community engagement, social responsibility and meaningful service to society.',
      exploreCta: 'Explore Our Activities',
      joinCta: 'Become an NSS Volunteer',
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
      introKicker: 'Institutional Mandate',
      introHeading: 'Education Through Community Service',
      introBody:
        'The National Service Scheme (NSS) is a Central Sector Scheme of the Government of India, Ministry of Youth Affairs & Sports, enabling college students to develop personality and civic responsibility through sustained community engagement.',
      learnMoreNss: 'Read About NSS',
      featuredActivities: 'Recent Activities',
      viewAllActivities: 'View All Activities',
      upcomingEvents: 'Upcoming Events',
      viewAllEvents: 'View Event Calendar',
      featuredGallery: 'Activity Gallery',
      viewGallery: 'Open Full Gallery',
      latestNotices: 'Latest Notices & Circulars',
      viewAllNotices: 'All Notices',
      achievementsHeading: 'Awards & Recognitions',
      viewAllAchievements: 'All Achievements',
      ctaHeadline: 'Be the Change. Serve the Nation.',
      ctaBody:
        'Join the NSS unit at Government Engineering College Godda to contribute to literacy, environmental conservation, public health, and rural development across Jharkhand.',
      ctaButton: 'Become an NSS Volunteer',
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
      pageTitle: 'Events & Registrations',
      pageSubtitle: 'Register for upcoming NSS programmes, inspect schedules, and review completed event reports.',
      upcoming: 'Upcoming',
      ongoing: 'Ongoing',
      completed: 'Completed',
      allEvents: 'All Events',
      registerNow: 'Register for Event',
      registered: 'Registered',
      cancelRegistration: 'Cancel Registration',
      registrationClosed: 'Registration Closed',
      signInToRegister: 'Sign in as Volunteer to Register',
      venue: 'Venue',
      deadline: 'Registration Deadline',
      capacity: 'Capacity',
      eligibility: 'Eligibility',
      instructions: 'Participant Instructions',
      calendarView: 'Calendar View',
      listView: 'List View',
      emptyState: 'No events found in this category.',
      registrationSuccess: 'Your event registration is confirmed.',
      cancelSuccess: 'Your event registration has been cancelled.',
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
    register: {
      pageTitle: 'NSS Volunteer Registration',
      pageSubtitle: 'Apply to join the National Service Scheme unit at Government Engineering College Godda.',
      formSectionTitle: 'Student Application Form',
      trackSectionTitle: 'Track Application Status',
      trackPlaceholder: 'Enter Reference Number (e.g. NSS-APP-2026-...)',
      trackButton: 'Check Status',
      trackNotFound: 'No application found with that reference number. Please verify and try again.',
      fullName: 'Full Name',
      studentRegNo: 'University / Student Registration Number',
      rollNo: 'College Roll Number',
      department: 'Department',
      semester: 'Current Semester',
      academicBatch: 'Academic Batch',
      mobile: 'Mobile Number',
      email: 'Email Address',
      address: 'Residential / Hostel Address',
      areasOfInterest: 'Areas of Service Interest',
      previousExperience: 'Previous Volunteering Experience (Optional)',
      motivation: 'Motivation to Join NSS',
      profilePictureUrl: 'Profile Photo URL (Optional)',
      consentText:
        'I declare that the information submitted is true and I agree to abide by the discipline, code of conduct, and community service objectives of NSS GEC Godda.',
      submitButton: 'Submit Volunteer Application',
      submitting: 'Submitting Application...',
      successTitle: 'Application Submitted Successfully',
      successRefLabel: 'Your Application Reference Number',
      successInstruction: 'Save this reference number to check your review status below. Approved applicants are issued an official Volunteer ID and portal activation.',
    },
    portal: {
      pageTitle: 'Volunteer Portal',
      signInPromptTitle: 'Volunteer Account Sign-In',
      signInPromptBody: 'Sign in securely with your institutional or registered Google account to access your Volunteer ID, event registrations, attendance hours, and downloadable certificates.',
      signInWithGoogle: 'Sign in with Google',
      welcomePrefix: 'Welcome,',
      volunteerIdLabel: 'Official Volunteer ID',
      membershipStatus: 'Membership Status',
      profileCompletion: 'Profile Completion',
      pendingApprovalTitle: 'Volunteer Profile Pending Approval',
      pendingApprovalBody:
        'Your Google account is signed in, but an active NSS Volunteer ID has not yet been linked to your email. If you have applied, track your application or contact the NSS GEC Godda unit office.',
      tabs: {
        overview: 'Overview',
        profile: 'My Profile',
        events: 'Events & Registrations',
        attendance: 'Attendance Records',
        certificates: 'My Certificates',
        notifications: 'Notifications',
      },
      editProfileTitle: 'Edit Permitted Profile Details',
      saveProfile: 'Save Changes',
      profileSaved: 'Profile updated successfully.',
      downloadCertificate: 'Download PDF Certificate',
      totalHours: 'Verified Service Hours',
      eventsAttended: 'Events Attended',
      certificatesEarned: 'Certificates Issued',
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
      mapTitle: 'Campus Location — Godda, Jharkhand',
      openInMaps: 'Open Location in Google Maps',
    },
    footer: {
      quickLinks: 'Quick Links',
      portalLinks: 'Portals & Services',
      contactInfo: 'Institutional Contact',
      privacyPolicy: 'Privacy Policy',
      termsConditions: 'Terms & Conditions',
      copyright: '© 2026 NSS Government Engineering College Godda. All rights reserved.',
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
  },
  hi: {
    brand: {
      shortTitle: 'एनएसएस जीईसी गोड्डा',
      fullTitle: 'राष्ट्रीय सेवा योजना — जीईसी गोड्डा',
      collegeName: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा, झारखंड',
      motto: 'मैं नहीं, बल्कि आप',
      tagline: 'युवा सशक्तिकरण, समाज सेवा।',
      footerStatement: 'समाज सेवा, युवा सशक्तिकरण, एक बेहतर राष्ट्र का निर्माण।',
      logoPlaceholderNote: 'आधिकारिक एनएसएस प्रतीक चिन्ह एडमिन सेटिंग्स में अपलोड होना शेष है',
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
      gallery: 'गैलरी',
      bloodDonation: 'रक्तदान',
      resources: 'सूचनाएँ',
      notices: 'सूचना पट्ट',
      achievements: 'उपलब्धियाँ',
      verifyCertificate: 'प्रमाणपत्र सत्यापन',
      contact: 'संपर्क',
      joinNss: 'एनएसएस से जुड़ें',
      volunteerPortal: 'स्वयंसेवक पोर्टल',
      adminDashboard: 'एडमिन डैशबोर्ड',
      signIn: 'स्वयंसेवक लॉगिन',
      signOut: 'लॉग आउट',
    },
    hero: {
      kicker: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा · झारखंड, भारत',
      titleLine1: 'राष्ट्रीय सेवा योजना',
      titleLine2: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा',
      mottoLabel: 'मैं नहीं, बल्कि आप',
      subtitle:
        'सामुदायिक सहभागिता, सामाजिक उत्तरदायित्व और समाज की सार्थक सेवा के माध्यम से युवाओं को सशक्त बनाना।',
      exploreCta: 'हमारी गतिविधियाँ देखें',
      joinCta: 'एनएसएस स्वयंसेवक बनें',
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
      introKicker: 'संस्थागत उद्देश्य',
      introHeading: 'सामुदायिक सेवा के माध्यम से शिक्षा',
      introBody:
        'राष्ट्रीय सेवा योजना (NSS) भारत सरकार के युवा मामले और खेल मंत्रालय की एक केंद्रीय क्षेत्र की योजना है, जो महाविद्यालय के विद्यार्थियों को सतत सामुदायिक सेवा के माध्यम से व्यक्तित्व विकास और नागरिक उत्तरदायित्व का अवसर प्रदान करती है।',
      learnMoreNss: 'एनएसएस के बारे में पढ़ें',
      featuredActivities: 'हाल की गतिविधियाँ',
      viewAllActivities: 'सभी गतिविधियाँ देखें',
      upcomingEvents: 'आगामी कार्यक्रम',
      viewAllEvents: 'कार्यक्रम कैलेंडर देखें',
      featuredGallery: 'गतिविधि गैलरी',
      viewGallery: 'पूरी गैलरी देखें',
      latestNotices: 'नवीनतम सूचनाएँ एवं परिपत्र',
      viewAllNotices: 'सभी सूचनाएँ',
      achievementsHeading: 'पुरस्कार एवं सम्मान',
      viewAllAchievements: 'सभी उपलब्धियाँ',
      ctaHeadline: 'परिवर्तन के वाहक बनें। राष्ट्र की सेवा करें।',
      ctaBody:
        'साक्षरता, पर्यावरण संरक्षण, जन-स्वास्थ्य और झारखंड में ग्रामीण विकास में योगदान देने के लिए राजकीय अभियंत्रण महाविद्यालय गोड्डा की एनएसएस इकाई से जुड़ें।',
      ctaButton: 'एनएसएस स्वयंसेवक बनें',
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
      pageTitle: 'कार्यक्रम एवं पंजीकरण',
      pageSubtitle: 'आगामी एनएसएस कार्यक्रमों के लिए पंजीकरण करें और पूर्ण हुए कार्यक्रमों के विवरण देखें।',
      upcoming: 'आगामी',
      ongoing: 'चल रहे',
      completed: 'पूर्ण',
      allEvents: 'सभी कार्यक्रम',
      registerNow: 'कार्यक्रम में पंजीकरण करें',
      registered: 'पंजीकृत',
      cancelRegistration: 'पंजीकरण रद्द करें',
      registrationClosed: 'पंजीकरण बंद',
      signInToRegister: 'पंजीकरण के लिए स्वयंसेवक लॉगिन करें',
      venue: 'स्थान',
      deadline: 'अंतिम तिथि',
      capacity: 'क्षमता',
      eligibility: 'पात्रता',
      instructions: 'प्रतिभागियों के लिए निर्देश',
      calendarView: 'कैलेंडर दृश्य',
      listView: 'सूची दृश्य',
      emptyState: 'इस श्रेणी में कोई कार्यक्रम उपलब्ध नहीं है।',
      registrationSuccess: 'आपका कार्यक्रम पंजीकरण सफलतापूर्वक हो गया है।',
      cancelSuccess: 'आपका कार्यक्रम पंजीकरण रद्द कर दिया गया है।',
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
    register: {
      pageTitle: 'एनएसएस स्वयंसेवक पंजीकरण',
      pageSubtitle: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा की राष्ट्रीय सेवा योजना इकाई में शामिल होने के लिए आवेदन करें।',
      formSectionTitle: 'छात्र आवेदन पत्र',
      trackSectionTitle: 'आवेदन स्थिति की जाँच करें',
      trackPlaceholder: 'संदर्भ संख्या दर्ज करें (जैसे NSS-APP-2026-...)',
      trackButton: 'स्थिति देखें',
      trackNotFound: 'इस संदर्भ संख्या का कोई आवेदन नहीं मिला। कृपया पुनः जाँचें।',
      fullName: 'पूरा नाम',
      studentRegNo: 'विश्वविद्यालय / छात्र पंजीकरण संख्या',
      rollNo: 'महाविद्यालय रोल नंबर',
      department: 'विभाग',
      semester: 'वर्तमान सेमेस्टर',
      academicBatch: 'शैक्षणिक सत्र (बैच)',
      mobile: 'मोबाइल नंबर',
      email: 'ईमेल पता',
      address: 'आवासीय / छात्रावास पता',
      areasOfInterest: 'सेवा रुचि के क्षेत्र',
      previousExperience: 'पूर्व स्वयंसेवा अनुभव (वैकल्पिक)',
      motivation: 'एनएसएस से जुड़ने की प्रेरणा',
      profilePictureUrl: 'प्रोफ़ाइल फ़ोटो यूआरएल (वैकल्पिक)',
      consentText:
        'मैं घोषणा करता/करती हूँ कि दी गई जानकारी सत्य है और मैं एनएसएस जीईसी गोड्डा के अनुशासन तथा समाज सेवा उद्देश्यों का पालन करूँगा/करूँगी।',
      submitButton: 'स्वयंसेवक आवेदन जमा करें',
      submitting: 'आवेदन जमा हो रहा है...',
      successTitle: 'आवेदन सफलतापूर्वक जमा हो गया',
      successRefLabel: 'आपकी आवेदन संदर्भ संख्या',
      successInstruction: 'नीचे स्थिति की जाँच करने के लिए इस संदर्भ संख्या को सुरक्षित रखें। स्वीकृति के पश्चात आधिकारिक स्वयंसेवक आईडी जारी की जाएगी।',
    },
    portal: {
      pageTitle: 'स्वयंसेवक पोर्टल',
      signInPromptTitle: 'स्वयंसेवक खाता लॉगिन',
      signInPromptBody: 'अपनी स्वयंसेवक आईडी, कार्यक्रम पंजीकरण, उपस्थिति घंटे और प्रमाणपत्र देखने के लिए अपने Google खाते से सुरक्षित लॉगिन करें।',
      signInWithGoogle: 'Google से लॉगिन करें',
      welcomePrefix: 'स्वागत है,',
      volunteerIdLabel: 'आधिकारिक स्वयंसेवक आईडी',
      membershipStatus: 'सदस्यता स्थिति',
      profileCompletion: 'प्रोफ़ाइल पूर्णता',
      pendingApprovalTitle: 'स्वयंसेवक प्रोफ़ाइल स्वीकृति लंबित है',
      pendingApprovalBody:
        'आपका Google खाता लॉगिन है, परंतु अभी तक आपके ईमेल से कोई सक्रिय एनएसएस स्वयंसेवक आईडी संबद्ध नहीं है।',
      tabs: {
        overview: 'सारांश',
        profile: 'मेरी प्रोफ़ाइल',
        events: 'कार्यक्रम एवं पंजीकरण',
        attendance: 'उपस्थिति अभिलेख',
        certificates: 'मेरे प्रमाणपत्र',
        notifications: 'सूचनाएँ',
      },
      editProfileTitle: 'अनुमत प्रोफ़ाइल विवरण संपादित करें',
      saveProfile: 'परिवर्तन सहेजें',
      profileSaved: 'प्रोफ़ाइल सफलतापूर्वक अद्यतन हो गई।',
      downloadCertificate: 'पीडीएफ प्रमाणपत्र डाउनलोड करें',
      totalHours: 'सत्यापित सेवा घंटे',
      eventsAttended: 'उपस्थित कार्यक्रम',
      certificatesEarned: 'जारी प्रमाणपत्र',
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
      mapTitle: 'परिसर मानचित्र — गोड्डा, झारखंड',
      openInMaps: 'Google Maps में स्थान खोलें',
    },
    footer: {
      quickLinks: 'त्वरित लिंक',
      portalLinks: 'पोर्टल एवं सेवाएँ',
      contactInfo: 'संस्थागत संपर्क',
      privacyPolicy: 'गोपनीयता नीति',
      termsConditions: 'नियम एवं शर्तें',
      copyright: '© 2026 एनएसएस राजकीय अभियंत्रण महाविद्यालय गोड्डा। सर्वाधिकार सुरक्षित।',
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
  },
};
