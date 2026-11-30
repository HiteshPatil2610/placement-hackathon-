import type { RecruitmentStageType } from "@prisma/client";

/**
 * The words the job description reader looks for (see `jd-reader.ts`).
 *
 * Plain data, so it can be extended without touching the matching rules.
 * Each skill has a canonical name (what the form gets) and the ways a JD
 * writes it. An alias is matched as a whole word, ignoring case, unless it
 * is marked `exact` (short or common words such as "Go", "R", "C", "IT",
 * which would otherwise match ordinary English).
 */

export interface SkillTerm {
  name: string;
  aliases: string[];
  /** Aliases that must match with this exact capitalisation. */
  exact?: string[];
}

export const SKILL_TERMS: SkillTerm[] = [
  // Languages
  { name: "Java", aliases: ["java", "core java", "advanced java"] },
  { name: "Python", aliases: ["python", "python3"] },
  { name: "C++", aliases: ["c++", "cpp"] },
  { name: "C", aliases: ["c language", "c programming"], exact: ["C"] },
  { name: "C#", aliases: ["c#", "c sharp", "csharp"] },
  { name: "JavaScript", aliases: ["javascript", "js", "ecmascript", "es6"] },
  { name: "TypeScript", aliases: ["typescript"] },
  { name: "Go", aliases: ["golang", "go language"], exact: ["Go"] },
  { name: "Rust", aliases: ["rust"] },
  { name: "Kotlin", aliases: ["kotlin"] },
  { name: "Swift", aliases: ["swift ui", "swiftui"], exact: ["Swift"] },
  { name: "PHP", aliases: ["php"] },
  { name: "Ruby", aliases: ["ruby"] },
  { name: "Scala", aliases: ["scala"] },
  { name: "R", aliases: ["r programming", "r language"], exact: ["R"] },
  { name: "MATLAB", aliases: ["matlab"] },
  { name: "Dart", aliases: ["dart"] },
  { name: "Bash", aliases: ["bash", "shell scripting"] },
  { name: "Verilog", aliases: ["verilog", "systemverilog"] },
  { name: "VHDL", aliases: ["vhdl"] },
  // Web and mobile
  { name: "HTML", aliases: ["html", "html5"] },
  { name: "CSS", aliases: ["css", "css3"] },
  { name: "React", aliases: ["reactjs", "react.js"], exact: ["React"] },
  { name: "Angular", aliases: ["angular", "angularjs"] },
  { name: "Vue.js", aliases: ["vue", "vuejs", "vue.js"] },
  { name: "Next.js", aliases: ["next.js", "nextjs"] },
  { name: "Node.js", aliases: ["nodejs", "node.js"], exact: ["Node"] },
  { name: "Express.js", aliases: ["expressjs", "express.js"], exact: ["Express"] },
  { name: "Django", aliases: ["django"] },
  { name: "Flask", aliases: ["flask"] },
  { name: "FastAPI", aliases: ["fastapi"] },
  { name: "Spring Boot", aliases: ["spring boot", "springboot", "spring framework", "spring mvc"] },
  { name: ".NET", aliases: [".net", "dotnet", "asp.net"] },
  { name: "REST APIs", aliases: ["rest api", "rest apis", "restful", "restful apis"] },
  { name: "GraphQL", aliases: ["graphql"] },
  { name: "Android", aliases: ["android"] },
  { name: "iOS", aliases: ["ios"] },
  { name: "Flutter", aliases: ["flutter"] },
  { name: "React Native", aliases: ["react native"] },
  // Data
  { name: "SQL", aliases: ["sql", "rdbms"] },
  { name: "MySQL", aliases: ["mysql"] },
  { name: "PostgreSQL", aliases: ["postgresql", "postgres"] },
  { name: "MongoDB", aliases: ["mongodb", "mongo"] },
  { name: "Oracle", aliases: ["oracle db", "oracle database", "pl/sql"] },
  { name: "Redis", aliases: ["redis"] },
  { name: "Excel", aliases: ["ms excel", "microsoft excel", "advanced excel"], exact: ["Excel"] },
  { name: "Power BI", aliases: ["power bi", "powerbi"] },
  { name: "Tableau", aliases: ["tableau"] },
  { name: "Pandas", aliases: ["pandas"] },
  { name: "NumPy", aliases: ["numpy"] },
  { name: "Machine Learning", aliases: ["machine learning", "ml"] },
  { name: "Deep Learning", aliases: ["deep learning"] },
  { name: "Data Analysis", aliases: ["data analysis", "data analytics"] },
  { name: "Data Structures", aliases: ["data structures", "dsa", "data structures and algorithms"] },
  { name: "Algorithms", aliases: ["algorithms"] },
  { name: "Statistics", aliases: ["statistics"] },
  { name: "TensorFlow", aliases: ["tensorflow"] },
  { name: "PyTorch", aliases: ["pytorch"] },
  { name: "NLP", aliases: ["nlp", "natural language processing"] },
  { name: "Computer Vision", aliases: ["computer vision", "opencv"] },
  { name: "Generative AI", aliases: ["generative ai", "genai", "llm", "llms"] },
  { name: "Big Data", aliases: ["big data", "hadoop"] },
  { name: "Apache Spark", aliases: ["apache spark", "pyspark"], exact: ["Spark"] },
  // Platforms and tools
  { name: "AWS", aliases: ["aws", "amazon web services"] },
  { name: "Azure", aliases: ["azure", "microsoft azure"] },
  { name: "Google Cloud", aliases: ["gcp", "google cloud"] },
  { name: "Docker", aliases: ["docker"] },
  { name: "Kubernetes", aliases: ["kubernetes", "k8s"] },
  { name: "Git", aliases: ["git", "github", "gitlab"] },
  { name: "Linux", aliases: ["linux", "unix"] },
  { name: "CI/CD", aliases: ["ci/cd", "jenkins", "github actions"] },
  { name: "Microservices", aliases: ["microservices", "microservice"] },
  { name: "Selenium", aliases: ["selenium"] },
  { name: "Software Testing", aliases: ["software testing", "manual testing", "automation testing"] },
  { name: "Cyber Security", aliases: ["cyber security", "cybersecurity", "information security"] },
  { name: "Networking", aliases: ["computer networks", "networking", "tcp/ip"] },
  { name: "Operating Systems", aliases: ["operating systems", "operating system"] },
  { name: "DBMS", aliases: ["dbms", "database management"] },
  { name: "OOP", aliases: ["oop", "oops", "object oriented programming", "object-oriented programming"] },
  { name: "System Design", aliases: ["system design"] },
  { name: "Salesforce", aliases: ["salesforce"] },
  { name: "SAP", aliases: ["sap abap", "sap fico"], exact: ["SAP"] },
  // Core engineering
  { name: "AutoCAD", aliases: ["autocad"] },
  { name: "SolidWorks", aliases: ["solidworks"] },
  { name: "CATIA", aliases: ["catia"] },
  { name: "ANSYS", aliases: ["ansys"] },
  { name: "Embedded Systems", aliases: ["embedded systems", "embedded c", "embedded software"] },
  { name: "IoT", aliases: ["iot", "internet of things"] },
  { name: "PLC", aliases: ["plc", "scada"] },
  { name: "VLSI", aliases: ["vlsi"] },
  { name: "Digital Electronics", aliases: ["digital electronics"] },
  { name: "Microcontrollers", aliases: ["microcontrollers", "microcontroller", "arduino", "8051"] },
  { name: "Signal Processing", aliases: ["signal processing", "dsp"] },
  // Professional
  { name: "Communication", aliases: ["communication skills", "verbal communication", "written communication"] },
  { name: "Problem Solving", aliases: ["problem solving", "problem-solving"] },
  { name: "Teamwork", aliases: ["teamwork", "team player"] },
  { name: "Leadership", aliases: ["leadership"] },
  { name: "Aptitude", aliases: ["quantitative aptitude", "logical reasoning"] },
];

/**
 * Selection rounds, in the words a JD uses, with the form's round name and
 * the Super Admin's stage type. Order in the JD decides order on the drive.
 */
export interface RoundTerm {
  name: string;
  stageType: RecruitmentStageType;
  aliases: string[];
  exact?: string[];
}

export const ROUND_TERMS: RoundTerm[] = [
  {
    name: "Aptitude Test",
    stageType: "APTITUDE",
    aliases: ["aptitude test", "aptitude round", "aptitude assessment", "online assessment", "online test", "written test"],
    exact: ["OA"],
  },
  { name: "Coding Test", stageType: "CODING", aliases: ["coding test", "coding round", "coding assessment", "hackerrank", "programming test"] },
  { name: "Group Discussion", stageType: "GROUP_DISCUSSION", aliases: ["group discussion"], exact: ["GD"] },
  {
    name: "Technical Interview",
    stageType: "TECHNICAL_INTERVIEW",
    aliases: ["technical interview", "technical round", "technical interviews", "tech interview"],
  },
  { name: "Managerial Interview", stageType: "MANAGERIAL_INTERVIEW", aliases: ["managerial interview", "managerial round"] },
  { name: "Presentation", stageType: "PRESENTATION", aliases: ["presentation round", "case study presentation"] },
  { name: "HR Interview", stageType: "HR_INTERVIEW", aliases: ["hr interview", "hr round", "hr discussion", "personal interview"] },
];

/**
 * How JDs name branches, by the department each usually means. A
 * department is matched by its own code and name too (whatever the college
 * calls it), so this list only adds the common other spellings.
 */
export const BRANCH_ALIASES: { match: RegExp; aliases: string[]; exact?: string[] }[] = [
  {
    match: /comp|cse|computer/i,
    aliases: ["computer science", "computer engineering", "computer science and engineering", "cse", "comp"],
    exact: ["CS", "CSE", "CO"],
  },
  { match: /\bit\b|information tech/i, aliases: ["information technology"], exact: ["IT"] },
  {
    match: /extc|entc|e&tc|ece|electronics/i,
    aliases: [
      "electronics and telecommunication",
      "electronics & telecommunication",
      "electronics and communication",
      "electronics & communication",
      "extc",
      "entc",
      "e&tc",
      "ece",
      "electronics",
    ],
  },
  { match: /mech/i, aliases: ["mechanical", "mechanical engineering", "mech"] },
  { match: /civil/i, aliases: ["civil", "civil engineering"] },
  { match: /\bee\b|eee|electrical/i, aliases: ["electrical", "electrical engineering", "eee"], exact: ["EE"] },
  { match: /chem/i, aliases: ["chemical", "chemical engineering"] },
  { match: /\bai\b|aids|aiml|artificial/i, aliases: ["artificial intelligence", "ai & ds", "ai&ds", "aiml", "ai/ml", "ai & ml"] },
];

/** Phrases that open a drive to every branch. */
export const ALL_BRANCHES = /\b(all|any)\s+(branches|branch|streams|stream|disciplines|engineering branches|departments)\b/i;
