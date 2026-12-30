/** What the test data says: students, questions, notes. No logic here. */

export const STUDENTS: [name: string, school: string, district: string, year: "2027" | "2028"][] = [
  ["Sanduni Jayawardena", "Visakha Vidyalaya", "Colombo", "2027"],
  ["Kavindu Rathnayake", "Royal College", "Colombo", "2027"],
  ["Nethmi Wickramasinghe", "Mahamaya Girls' College", "Kandy", "2027"],
  ["Tharindu Bandara", "Maliyadeva College", "Kurunegala", "2027"],
  ["ඉෂාරා මධුෂානි", "Sujatha Vidyalaya", "Matara", "2027"],
  ["Dilshan Gunawardena", "Richmond College", "Galle", "2027"],
  ["Hasini Karunaratne", "Musaeus College", "Colombo", "2027"],
  ["Ravindu Senanayake", "Ananda College", "Colombo", "2027"],
  ["සචිනි ප්‍රභාෂ්වරී", "Ferguson High School", "Ratnapura", "2027"],
  ["Pasindu Lakshan", "St. Aloysius' College", "Galle", "2027"],
  ["Amaya Dissanayake", "Anuradhapura Central College", "Anuradhapura", "2027"],
  ["Fathima Rizna", "Badiudeen Mahmud Girls' College", "Kandy", "2027"],
  ["Chamod Herath", "Kegalu Vidyalaya", "Kegalle", "2027"],
  ["Nadeesha Kumari", "Princess of Wales' College", "Colombo", "2027"],
  ["Yasiru Abeysekara", "Taxila Central College", "Kalutara", "2027"],
  ["Vithursha Selvarajah", "Vembadi Girls' High School", "Jaffna", "2027"],
  ["Gayan Pushpakumara", "Bandarawela Central College", "Badulla", "2028"],
  ["Oshadi Nimsara", "Devi Balika Vidyalaya", "Colombo", "2028"],
  ["Malith Jayasuriya", "Rahula College", "Matara", "2028"],
  ["Senuri Alwis", "Holy Family Convent", "Gampaha", "2028"],
  ["Mohamed Aslam", "Zahira College", "Colombo", "2028"],
  ["Dinithi Ekanayake", "Girls' High School", "Kandy", "2028"],
  ["Lahiru Madushanka", "Royal Central College", "Polonnaruwa", "2028"],
  ["Imasha Perera", "Sri Sumangala College", "Kalutara", "2028"],
];

export type Q = {
  text: string;
  options?: string[];
  /** One index, or several for a "choose all" question; none for a written one. */
  right?: number | number[];
  why: string;
  marks?: number;
  picture?: boolean;
};

export const CONSTITUTIONS: Q[] = [
  { text: "Which commission recommended universal adult franchise for Ceylon?", options: ["Colebrooke-Cameron Commission", "Donoughmore Commission", "Soulbury Commission", "Kandyan Peasantry Commission"], right: 1, why: "The Donoughmore constitution of 1931 gave the vote to men and women." },
  { text: "In which year did Ceylon become a republic?", options: ["1947", "1948", "1972", "1978"], right: 2, why: "The first republican constitution came into force on 22 May 1972, and the name changed to Sri Lanka." },
  { text: "The Soulbury constitution set up a second chamber called the …", options: ["Senate", "House of Lords", "State Council", "National State Assembly"], right: 0, why: "The Senate was the upper house until it was abolished in 1971." },
  { text: "The present constitution of Sri Lanka came into force in …", options: ["May 1972", "February 1978", "September 1978", "November 1987"], right: 2, why: "It came into force on 7 September 1978." },
  { text: "Which features came with the 1978 constitution? Choose all that apply.", options: ["An executive president", "Proportional representation", "A second chamber", "The office of Governor-General"], right: [0, 1], why: "The second chamber and the Governor-General had both ended by 1972.", marks: 2 },
  { text: "Who was the first executive president of Sri Lanka?", options: ["William Gopallawa", "J. R. Jayewardene", "R. Premadasa", "D. B. Wijetunga"], right: 1, why: "William Gopallawa was president under the 1972 constitution, without executive powers." },
  { text: "Which amendment created the provincial councils?", options: ["6th", "13th", "17th", "19th"], right: 1, why: "The 13th Amendment was passed in November 1987, after the Indo-Lanka Accord." },
  { text: "How many members does the Parliament of Sri Lanka have?", options: ["168", "196", "225", "250"], right: 2, why: "196 are elected from the districts and 29 come from the national list." },
  { text: "Name the branch marked X in this picture and give its main task.", why: "X is the judiciary. It interprets the law and settles disputes.", marks: 3, picture: true },
  { text: "Give two differences between the president under the 1972 and the 1978 constitutions.", why: "1972: a nominal head, chosen by the prime minister. 1978: elected by the people, head of the government as well as the state.", marks: 4 },
];

export const MONTHLY_SI: Q[] = [
  { text: "රාජ්‍යයක මූලික අංග ගණන කීයද?", options: ["දෙකකි", "තුනකි", "හතරකි", "පහකි"], right: 2, why: "ජනතාව, භූමිය, ආණ්ඩුව සහ පරමාධිපත්‍යය යන අංග හතරයි." },
  { text: "පහත සඳහන් දේවලින් රාජ්‍යයක අංගයක් නොවන්නේ කුමක්ද?", options: ["ජනතාව", "භූමිය", "පරමාධිපත්‍යය", "දේශපාලන පක්ෂ"], right: 3, why: "දේශපාලන පක්ෂ නොමැතිව වුවද රාජ්‍යයක් පැවතිය හැකිය." },
  { text: "“ලෙවියතන්” කෘතියේ කතුවරයා කවුද?", options: ["ජෝන් ලොක්", "තෝමස් හොබ්ස්", "ජීන් ජැක් රූසෝ", "මොන්ටෙස්කියු"], right: 1, why: "තෝමස් හොබ්ස් විසින් 1651 දී පළ කරන ලදී." },
  { text: "පහත රටවලින් ඒකීය රාජ්‍ය මොනවාද? නිවැරදි සියල්ල තෝරන්න.", options: ["ශ්‍රී ලංකාව", "ප්‍රංශය", "ඇමෙරිකා එක්සත් ජනපදය", "ඕස්ට්‍රේලියාව"], right: [0, 1], why: "ඇමෙරිකා එක්සත් ජනපදය සහ ඕස්ට්‍රේලියාව ෆෙඩරල් රාජ්‍ය වේ.", marks: 2 },
  { text: "ලිඛිත නොවන ව්‍යවස්ථාවකට හොඳම උදාහරණය කුමක්ද?", options: ["ඉන්දියාව", "එක්සත් රාජධානිය", "ශ්‍රී ලංකාව", "ජපානය"], right: 1, why: "එක්සත් රාජධානියේ ව්‍යවස්ථාව තනි ලේඛනයක් ලෙස සම්පාදනය කර නැත." },
  { text: "මෙම රූපයේ X ලෙස දක්වා ඇති ආයතනය කුමක්ද?", options: ["ව්‍යවස්ථාදායකය", "විධායකය", "අධිකරණය", "මාධ්‍ය"], right: 2, why: "රූපයේ දැක්වෙන්නේ බලතල බෙදීමේ මූලධර්මයයි.", picture: true },
  { text: "ශ්‍රී ලංකාවේ මූලික අයිතිවාසිකම් පෙත්සම් විභාග කරන්නේ කුමන අධිකරණයද?", options: ["මහේස්ත්‍රාත් අධිකරණය", "මහාධිකරණය", "අභියාචනාධිකරණය", "ශ්‍රේෂ්ඨාධිකරණය"], right: 3, why: "ව්‍යවස්ථාවේ 126 වන ව්‍යවස්ථාව යටතේ ශ්‍රේෂ්ඨාධිකරණයට එම බලය හිමිය." },
  { text: "පරමාධිපත්‍යය යන්නෙන් අදහස් කරන්නේ කුමක්දැයි කෙටියෙන් පැහැදිලි කරන්න.", why: "රාජ්‍යයක් තුළ ඇති ඉහළම බලය. එය අභ්‍යන්තර සහ බාහිර වශයෙන් දෙආකාරය.", marks: 4 },
];

export const THINKERS: Q[] = [
  { text: "Who wrote “The Republic”?", options: ["Aristotle", "Plato", "Socrates", "Cicero"], right: 1, why: "Plato wrote it as a conversation led by Socrates." },
  { text: "Which thinker said that man is by nature a political animal?", options: ["Aristotle", "Plato", "Hobbes", "Marx"], right: 0, why: "The line is from Aristotle's “Politics”." },
  { text: "Who wrote about the separation of powers in “The Spirit of the Laws”?", options: ["Rousseau", "Locke", "Montesquieu", "Bodin"], right: 2, why: "Montesquieu published it in 1748." },
  { text: "Which of these are social contract thinkers? Choose all that apply.", options: ["Thomas Hobbes", "John Locke", "Jean-Jacques Rousseau", "Niccolò Machiavelli"], right: [0, 1, 2], why: "Machiavelli wrote about how rulers keep power, not about a contract.", marks: 2 },
  { text: "“The Prince” was written by …", options: ["Niccolò Machiavelli", "John Stuart Mill", "Jean Bodin", "Karl Marx"], right: 0, why: "It was written about 1513 and printed in 1532." },
  { text: "The idea of the “general will” belongs to …", options: ["Hobbes", "Locke", "Rousseau", "Bentham"], right: 2, why: "Rousseau explains it in “The Social Contract” (1762)." },
  { text: "Who wrote “On Liberty”?", options: ["John Stuart Mill", "Jeremy Bentham", "Edmund Burke", "Thomas Paine"], right: 0, why: "Mill published it in 1859." },
  { text: "“The Communist Manifesto” was written by Karl Marx and …", options: ["Vladimir Lenin", "Friedrich Engels", "Rosa Luxemburg", "G. W. F. Hegel"], right: 1, why: "It came out in 1848." },
];

export const WORLD: Q[] = [
  { text: "How many permanent members does the UN Security Council have?", options: ["5", "10", "15", "20"], right: 0, why: "China, France, Russia, the United Kingdom and the United States." },
  { text: "Where is the SAARC secretariat?", options: ["Colombo", "New Delhi", "Kathmandu", "Dhaka"], right: 2, why: "It opened in Kathmandu, Nepal, in 1987." },
  { text: "The United Nations was founded in …", options: ["1919", "1945", "1948", "1955"], right: 1, why: "The Charter came into force on 24 October 1945." },
  { text: "Which body of the UN settles disputes between states?", options: ["General Assembly", "International Court of Justice", "Secretariat", "Economic and Social Council"], right: 1, why: "The International Court of Justice sits in The Hague." },
  { text: "Explain non-alignment in two sentences.", why: "Staying out of the military blocs of the Cold War while judging each world issue on its merits.", marks: 3 },
];

/** Written answers students give, best first. */
export const WRITTEN = [
  "The judiciary. It interprets the law, settles disputes and protects the rights of the people from the other two branches.",
  "It is the courts. They decide cases.",
  "බලය බෙදීම. අධිකරණය නීතිය අර්ථ නිරූපණය කරයි.",
  "I am not sure, but I think it makes the laws.",
];

export const FEEDBACK = [
  "Very good structure. Add one Sri Lankan example to each point next time.",
  "Good start. Your second answer stops too early: explain why, not only what.",
  "ඉතා හොඳයි. පිළිතුරේ අවසානයේ නිගමනයක් ලියන්න.",
  "Read the question again before you write. Two points here answer a different question.",
];

export const NOTES: Record<string, { title: string; points: string[] }> = {
  state: { title: "The state and sovereignty", points: ["A state has four parts: people, territory, government and sovereignty.", "Sovereignty is the highest power inside a state. It has an internal and an external side.", "Jean Bodin gave the first full theory of sovereignty in 1576.", "A government changes; the state goes on."] },
  constitution: { title: "Constitutions of Sri Lanka", points: ["1931 Donoughmore: State Council, executive committees, votes for all adults.", "1947 Soulbury: cabinet government, House of Representatives and Senate.", "1972: a republic, one house, the National State Assembly.", "1978: an executive president and proportional representation."] },
  statesi: { title: "රාජ්‍යය සහ පරමාධිපත්‍යය", points: ["රාජ්‍යයක අංග හතරකි: ජනතාව, භූමිය, ආණ්ඩුව සහ පරමාධිපත්‍යය.", "පරමාධිපත්‍යය යනු රාජ්‍යයක් තුළ ඇති ඉහළම බලයයි.", "ආණ්ඩු වෙනස් වුවද රාජ්‍යය නොනැසී පවතී."] },
  government: { title: "Forms of government", points: ["Unitary: one centre holds the power. Sri Lanka and France.", "Federal: power is shared by the constitution. The USA and Australia.", "Parliamentary: the executive depends on parliament.", "Presidential: the executive is elected separately."] },
  world: { title: "International relations", points: ["The United Nations began in 1945 and has six main organs.", "Five permanent members of the Security Council hold a veto.", "SAARC was founded in Dhaka in 1985.", "Sri Lanka hosted the Non-Aligned summit in Colombo in 1976."] },
};

export const ESSAY_QUESTIONS = [
  "1. “The separation of powers protects the freedom of the people.” Discuss with examples. (25 marks)",
  "2. Compare the powers of the president under the 1972 and 1978 constitutions of Sri Lanka. (25 marks)",
  "3. ශ්‍රී ලංකාවේ පළාත් සභා ක්‍රමයේ වැදගත්කම සහ සීමා පැහැදිලි කරන්න. (ලකුණු 25)",
];
