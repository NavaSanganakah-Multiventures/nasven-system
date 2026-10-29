export interface CourseLesson {
  id: string;
  title: string;
  duration: string;
  durationSeconds: number;
  type: 'video' | 'audio' | 'article' | 'quiz';
  completed: boolean;
  videoUrl?: string;
  summary: string;
}

export interface CourseModule {
  id: string;
  title: string;
  lessons: CourseLesson[];
}

export interface Course {
  id: string;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  category: 'Vedic Science' | 'Astronomy' | 'Sanskrit' | 'Darshan' | 'Mathematics';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  instructor: string;
  instructorRole: string;
  thumbnail: string;
  rating: number;
  enrolledStudents: number;
  totalHours: number;
  progressPercent: number;
  modules: CourseModule[];
}

export interface LiveSession {
  id: string;
  title: string;
  topic: string;
  acharya: string;
  scheduledTime: string;
  isLive: boolean;
  attendeesCount: number;
  streamUrl: string;
  activePoll?: {
    id: string;
    question: string;
    options: { id: number; text: string; votes: number }[];
    totalVotes: number;
  };
}

export interface DoubtItem {
  id: string;
  title: string;
  description: string;
  author: string;
  courseTag: string;
  timestamp: string;
  upvotes: number;
  answersCount: number;
  isResolved: boolean;
  answers: {
    id: string;
    author: string;
    role: string;
    text: string;
    timestamp: string;
    isAccepted?: boolean;
    upvotes: number;
  }[];
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  tier: 'bronze' | 'silver' | 'gold' | 'celestial';
  unlockedAt?: string;
  isUnlocked: boolean;
}

export interface StudentProfile {
  name: string;
  title: string;
  studentId: string;
  gyanPoints: number;
  streakDays: number;
  tierLevel: string;
  coursesEnrolled: number;
  coursesCompleted: number;
  studyHours: number;
  badges: Badge[];
}

export const INITIAL_STUDENT_PROFILE: StudentProfile = {
  name: "आदित्य नारायण शर्मा",
  title: "साधक (Level 4)",
  studentId: "NAS-AV-2026-089",
  gyanPoints: 2450,
  streakDays: 14,
  tierLevel: "अन्वेषक (Inquirer)",
  coursesEnrolled: 4,
  coursesCompleted: 1,
  studyHours: 42.5,
  badges: [
    {
      id: "b1",
      name: "प्रथम दीक्षा",
      description: "स्वाध्याय वेदिका में प्रथम नामांकन एवं अध्ययन प्रारंभ",
      icon: "Sparkles",
      tier: "bronze",
      unlockedAt: "10 Oct 2026",
      isUnlocked: true,
    },
    {
      id: "b2",
      name: "सूर्य तपस्वी",
      description: "लगातार 14 दिन दैनिक स्वाध्याय की अखंड श्रृंखला (Streak)",
      icon: "Sun",
      tier: "gold",
      unlockedAt: "24 Oct 2026",
      isUnlocked: true,
    },
    {
      id: "b3",
      name: "शास्त्र प्रवीण",
      description: "क्विज़ में शत-प्रतिशत (100%) अंक अर्जित किए",
      icon: "Award",
      tier: "celestial",
      unlockedAt: "18 Oct 2026",
      isUnlocked: true,
    },
    {
      id: "b4",
      name: "संशय भेदी",
      description: "5 से अधिक प्रश्नों का समाधान प्राप्त किया एवं सहपाठियों की सहायता की",
      icon: "HelpCircle",
      tier: "silver",
      unlockedAt: "21 Oct 2026",
      isUnlocked: true,
    },
    {
      id: "b5",
      name: "काल ज्ञानी",
      description: "वैदिक खगोल शास्त्र के सभी अध्याय सफलतापूर्वक पूर्ण",
      icon: "Compass",
      tier: "celestial",
      isUnlocked: false,
    },
  ],
};

export const INITIAL_COURSES: Course[] = [
  {
    id: "c1",
    title: "वैदिक खगोल शास्त्र एवं काल गणना",
    slug: "vedic-astronomy-time-computation",
    subtitle: "सूर्य सिद्धान्त, पञ्चाङ्ग गणित एवं आकाशीय पिण्डों की गति का वैज्ञानिक अध्ययन",
    description: "इस पाठ्यक्रम में हम प्राचीन भारतीय खगोल विज्ञान के मूलभूत सिद्धांतों, नक्षत्र गति, अयनचलन, सूर्य सिद्धान्त के गणितीय नियमों और आधुनिक खगोल भौतिकी के साथ उनके सामंजस्य का अन्वेषण करेंगे।",
    category: "Astronomy",
    difficulty: "Intermediate",
    instructor: "आचार्य पं. धीरेन्द्र त्रिपाठी",
    instructorRole: "संस्थापक एवं मुख्य आचार्य, Nasven",
    thumbnail: "https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?w=800&auto=format&fit=crop&q=80",
    rating: 4.9,
    enrolledStudents: 1420,
    totalHours: 18.5,
    progressPercent: 65,
    modules: [
      {
        id: "m1",
        title: "प्रथम खण्ड: खगोलिकी परिचय एवं काल की इकाइयां",
        lessons: [
          {
            id: "l101",
            title: "1.1 काल स्वरूप: त्रुटि से कल्प तक की गणना",
            duration: "24:15",
            durationSeconds: 1455,
            type: "video",
            completed: true,
            summary: "सूक्ष्मतम काल (त्रुटि, वेध, लव, निमेष) से लेकर चतुर्युगी और मन्वन्तर की विस्तृत गणितीय व्याख्या।"
          },
          {
            id: "l102",
            title: "1.2 सूर्य सिद्धान्त का ऐतिहासिक एवं वैज्ञानिक परिप्रेक्ष्य",
            duration: "32:40",
            durationSeconds: 1960,
            type: "video",
            completed: true,
            summary: "सूर्य सिद्धान्त का आविर्भाव, वेधशालाओं का निर्माण और आधुनिक ग्रहीय मॉडल्स के साथ तुलना।"
          },
          {
            id: "l103",
            title: "1.3 प्रथम खण्ड स्व-मूल्यांकन क्विज़",
            duration: "15:00",
            durationSeconds: 900,
            type: "quiz",
            completed: true,
            summary: "काल गणना के नियमों पर 10 बहुविकल्पीय प्रश्नों का मूल्यांकन।"
          }
        ]
      },
      {
        id: "m2",
        title: "द्वितीय खण्ड: ग्रहीय कक्षाएं, अयन एवं संक्रान्ति",
        lessons: [
          {
            id: "l201",
            title: "2.1 राशि-चक्र (Zodiac) एवं 27 नक्षत्रों का विभाजन",
            duration: "28:10",
            durationSeconds: 1690,
            type: "video",
            completed: true,
            summary: "360 डिग्री भचक्र को 12 राशियों और 27 नक्षत्रों (तथा अभिजित) में विभाजन के सूत्र।"
          },
          {
            id: "l202",
            title: "2.2 सायन एवं निरयन गणना पद्धति और अयनांश",
            duration: "35:12",
            durationSeconds: 2112,
            type: "video",
            completed: false,
            summary: "पृथ्वी के अक्षीय घूर्णन (Precession of Equinoxes) के कारण अयनांश की उत्पत्ति और गणना।"
          },
          {
            id: "l203",
            title: "2.3 ग्रहण गणित: सूर्य एवं चन्द्र ग्रहण के सटीक वेध सूत्र",
            duration: "41:00",
            durationSeconds: 2460,
            type: "video",
            completed: false,
            summary: "राहु-केतु नोड्स और पृथ्वी की छाया का ज्यामितीय विश्लेषण।"
          }
        ]
      }
    ]
  },
  {
    id: "c2",
    title: "संस्कृत व्याकरण एवं भाषा विज्ञान (पाणिनीय अष्टाध्यायी)",
    slug: "sanskrit-grammar-linguistics",
    subtitle: "माहेश्वर सूत्रों से लेकर आधुनिक कम्प्यूटेशनल लिंग्विस्टिक्स तक",
    description: "महर्षि पाणिनि की अष्टाध्यायी के 4000 सूत्रों की एल्गोरिथमिक संरचना का अध्ययन, जो आधुनिक कंप्यूटर विज्ञान की बैकस-नौर फॉर्म (BNF) और कम्पाइलर डिजाइन की जननी है।",
    category: "Sanskrit",
    difficulty: "Advanced",
    instructor: "विद्वान राघवेन्द्र शास्त्री",
    instructorRole: "वरिष्ठ संस्कृत भाषाविद्",
    thumbnail: "https://images.unsplash.com/photo-1457369804613-52c61a468e7d?w=800&auto=format&fit=crop&q=80",
    rating: 4.8,
    enrolledStudents: 980,
    totalHours: 24.0,
    progressPercent: 30,
    modules: [
      {
        id: "m201",
        title: "खण्ड 1: माहेश्वर सूत्र एवं प्रत्याहार निर्माण",
        lessons: [
          {
            id: "l301",
            title: "माहेश्वर 14 सूत्रों का नाद-विज्ञान एवं संरचना",
            duration: "19:40",
            durationSeconds: 1180,
            type: "video",
            completed: true,
            summary: "डमरू नाद से उत्पन्न 14 सूत्र और ध्वन्यात्मक क्रम।"
          },
          {
            id: "l302",
            title: "प्रत्याहार सिद्धि: अक्, इण्, हल्, अल् के नियम",
            duration: "25:15",
            durationSeconds: 1515,
            type: "video",
            completed: false,
            summary: "आदिरन्त्येन सहेता सूत्र के द्वारा 42 प्रत्याहारों का निर्माण।"
          }
        ]
      }
    ]
  },
  {
    id: "c3",
    title: "उपनिषद् दर्शन एवं आत्म-अन्वेषण (केनोपनिषद् एवं माण्डूक्य)",
    slug: "upanishad-darshan-self-inquiry",
    subtitle: "चेतना के चार स्तर (जाग्रत, स्वप्न, सुषुप्ति, तुरीय) और ओंकार मीमांसा",
    description: "जीवन के परम प्रश्नों, चेतना (Consciousness) के रहस्यों और अद्वैत वेदान्त के व्यावहारिक अनुशीलन का गहन स्वाध्याय सत्र।",
    category: "Darshan",
    difficulty: "Beginner",
    instructor: "आचार्य पं. धीरेन्द्र त्रिपाठी",
    instructorRole: "संस्थापक एवं मुख्य आचार्य, Nasven",
    thumbnail: "https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?w=800&auto=format&fit=crop&q=80",
    rating: 5.0,
    enrolledStudents: 2150,
    totalHours: 14.0,
    progressPercent: 85,
    modules: [
      {
        id: "m301",
        title: "खण्ड 1: माण्डूक्योपनिषद् एवं ओंकार का रहस्य",
        lessons: [
          {
            id: "l401",
            title: "सर्वं ह्येतद् ब्रह्म: सम्पूर्ण ब्रह्माण्ड ओंकार रूप",
            duration: "28:00",
            durationSeconds: 1680,
            type: "video",
            completed: true,
            summary: "प्रथम तीन मात्राएं और अमात्र तुरीय चेतना।"
          }
        ]
      }
    ]
  },
  {
    id: "c4",
    title: "वैदिक गणित एवं त्वरित अंकगणितीय सूत्र",
    slug: "vedic-mathematics-sutras",
    subtitle: "16 मुख्य सूत्र एवं 13 उपसूत्रों द्वारा तीव्रतम गणना पद्धतियां",
    description: "स्वामी भारती कृष्ण तीर्थ जी द्वारा संकलित 16 सूत्रों की सहायता से जटिल गुणा, भाग, वर्गमूल और बीजगणितीय समीकरणों को चुटकियों में हल करने की कला।",
    category: "Mathematics",
    difficulty: "Beginner",
    instructor: "डॉ. मुकुल वाजपेयी",
    instructorRole: "अंकगणित एवं ज्यामिति विशेषज्ञ",
    thumbnail: "https://images.unsplash.com/photo-1509228468518-180dd4864904?w=800&auto=format&fit=crop&q=80",
    rating: 4.9,
    enrolledStudents: 3100,
    totalHours: 12.0,
    progressPercent: 10,
    modules: [
      {
        id: "m401",
        title: "खण्ड 1: एकाधिकेन पूर्वेण एवं निखिलं नवतश्चरमं दशतः",
        lessons: [
          {
            id: "l501",
            title: "सूत्र 1: एकाधिकेन पूर्वेण का अनुप्रयोग",
            duration: "21:30",
            durationSeconds: 1290,
            type: "video",
            completed: true,
            summary: "जिन संख्याओं के अंत में 5 आता है उनके वर्ग एवं भिन्न विस्तार।"
          }
        ]
      }
    ]
  }
];

export const INITIAL_LIVE_SESSIONS: LiveSession[] = [
  {
    id: "live-1",
    title: "दैनिक सांध्य स्वाध्याय: सूर्य सिद्धान्त अयनचलन एवं ध्रुव तारा गति",
    topic: "वैदिक खगोल शास्त्र एवं काल गणना - विशेष इंटरएक्टिव शंका समाधान",
    acharya: "आचार्य पं. धीरेन्द्र त्रिपाठी",
    scheduledTime: "आज सायं 07:30 बजे (LIVE NOW)",
    isLive: true,
    attendeesCount: 342,
    streamUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    activePoll: {
      id: "poll-101",
      question: "सूर्य सिद्धान्त के अनुसार अयनचलन (Precession) की एक पूर्ण परिभ्रमण अवधि कितनी मानी गई है?",
      options: [
        { id: 1, text: "21,600 वर्ष", votes: 48 },
        { id: 2, text: "24,000 वर्ष (द्वे सहस्रे चतुश्चत्वारिंशत्)", votes: 215 },
        { id: 3, text: "25,920 वर्ष (प्लेटोनिक वर्ष)", votes: 62 },
        { id: 4, text: "4,32,000 वर्ष (कलियुग मान)", votes: 17 }
      ],
      totalVotes: 342
    }
  },
  {
    id: "live-2",
    title: "पाणिनीय व्याकरण अभ्यास वर्ग: माहेश्वर सूत्र उच्चारण एवं तालव्य ध्वनि",
    topic: "उच्चारण स्थान एवं अभ्यन्तर प्रयत्न",
    acharya: "विद्वान राघवेन्द्र शास्त्री",
    scheduledTime: "कल प्रातः 06:30 बजे IST",
    isLive: false,
    attendeesCount: 180,
    streamUrl: ""
  }
];

export const INITIAL_DOUBTS: DoubtItem[] = [
  {
    id: "d1",
    title: "सूर्य सिद्धान्त में 'चरखण्ड' और 'पलभा' का परस्पर क्या सम्बन्ध है?",
    description: "जब हम किसी स्थान के अक्षांश के अनुसार दिनमान और रात्रिमान की गणना करते हैं, तो विषुवत् छाया (पलभा) से चरखण्ड की उत्पत्ति का ज्यामितीय आधार क्या है?",
    author: "चिन्मय शर्मा (भोपाल)",
    courseTag: "वैदिक खगोल शास्त्र",
    timestamp: "2 घंटे पूर्व",
    upvotes: 18,
    answersCount: 2,
    isResolved: true,
    answers: [
      {
        id: "a1",
        author: "आचार्य पं. धीरेन्द्र त्रिपाठी",
        role: "मुख्य आचार्य",
        text: "उत्तम प्रश्न चिन्मय! पलभा स्थानीय अक्षांश (Latitude) का स्पर्शरेखा (Tangent) मान प्रदर्शित करती है। चरखण्ड स्थानीय दिनमान के 30 घटी से अधिक या कम होने का कोणिय अनुपात है। जब आप 12 अंगुल की शंकु को विषुवत दिन धूप में रखते हैं, तो उसकी दोपहर की छाया पलभा होती है। इससे लंका और स्थानीय देशान्तर का चर संस्कार सिद्ध होता है।",
        timestamp: "1 घंटा पूर्व",
        isAccepted: true,
        upvotes: 24
      }
    ]
  },
  {
    id: "d2",
    title: "अष्टाध्यायी में 'वृद्धिरादैच्' और 'अदेङ्गुणः' में संज्ञी और संज्ञा का क्रम भिन्न क्यों?",
    description: "वृद्धिरादैच् में पहले संज्ञा (वृद्धि) फिर संज्ञी (आदैच्) है, जबकि अदेङ्गुणः में पहले संज्ञी (अदेङ्) फिर संज्ञा (गुण) है। इस व्यतिक्रम का प्रयोजन क्या है?",
    author: "विदुषी गर्ग (वाराणसी)",
    courseTag: "संस्कृत व्याकरण",
    timestamp: "5 घंटे पूर्व",
    upvotes: 12,
    answersCount: 1,
    isResolved: false,
    answers: [
      {
        id: "a2",
        author: "विद्वान राघवेन्द्र शास्त्री",
        role: "संस्कृत भाषाविद्",
        text: "पाणिनि ने शास्त्र के आरम्भ में 'वृद्धि' शब्द को प्रथम स्थान पर मंगलाचरण के रूप में रखा है (वृद्धिशब्दस्य मङ्गलार्थत्वम्)। अतः प्रथम सूत्र में संज्ञा पहले आई, जबकि सामान्यतः व्याकरण नियमों में संज्ञी पूर्व में रहता है।",
        timestamp: "3 घंटे पूर्व",
        isAccepted: false,
        upvotes: 16
      }
    ]
  }
];

export const SAMPLE_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    question: "वैदिक काल गणना में 1 कल्प (Brahma's Day) में कितने मन्वन्तर होते हैं?",
    options: ["10 मन्वन्तर", "12 मन्वन्तर", "14 मन्वन्तर", "16 मन्वन्तर"],
    correctIndex: 2,
    explanation: "एक कल्प में 14 मन्वन्तर होते हैं, और प्रत्येक मन्वन्तर में 71 महायुग होते हैं। साथ ही 15 संधिकाल भी होते हैं।"
  },
  {
    id: 2,
    question: "सूर्य सिद्धान्त के अनुसार पृथ्वी की परिधि (Circumference) का मान लगभग कितना योजन बताया गया है?",
    options: ["3,200 योजन", "4,967 योजन", "5,059 योजन", "8,000 योजन"],
    correctIndex: 2,
    explanation: "सूर्य सिद्धान्त के भूपरिधि अध्याय में पृथ्वी की भू-परिधि 5059 योजन (या लगभग 24,800 मील) बताई गई है जो आधुनिक 24,901 मील से आश्चर्यजनक रूप से निकट है।"
  },
  {
    id: 3,
    question: "संस्कृत व्याकरण के माहेश्वर सूत्रों में अन्तिम अनुबन्ध वर्ण 'ण्' कितनी बार आता है?",
    options: ["1 बार", "2 बार (अइउण् एवं लण्)", "3 बार", "कोई नहीं"],
    correctIndex: 1,
    explanation: "माहेश्वर सूत्रों में 'ण्' अनुबन्ध वर्ण दो बार आता है: प्रथम सूत्र 'अइउण्' में और छठे सूत्र 'लण्' में। इसके आधार पर 'अण्' प्रत्याहार दो प्रकार का माना जाता है।"
  },
  {
    id: 4,
    question: "माण्डूक्योपनिषद् के अनुसार 'सुषुप्ति' अवस्था का अधिष्ठातृ रूप कौन सा है?",
    options: ["वैश्वानर", "तैजस", "प्राज्ञ", "तुरीय"],
    correctIndex: 2,
    explanation: "जाग्रत का वैश्वानर (अ-कार), स्वप्न का तैजस (उ-कार), और सुषुप्ति का प्राज्ञ (म-कार) रूप है।"
  }
];
