/* The shared question bank for the party games (Who Got It Wrong?, Bean Poker, Two Liars One Genius, Secret Twins,
   Hot Bean, Dodgy Dealer, Customs Check, Poisoned Tea).
   Every line ends with @Page: the Wikipedia article it was checked against (tests/check-facts.mjs does the checking).
   Things that can change over time are marked with * and were checked on 23 December 2026. Look at those again each year. */
(() => {
const L = s => s.trim().split('\n').map(x => x.trim()).filter(Boolean);
/* ---------- four-choice questions ----------
   topic + difficulty (1 everyone, 2 trickier) | question | right | wrong | wrong | wrong @ page */
const quiz = L(`
E1|What is the capital city of Uganda?|Kampala|Entebbe|Jinja|Gulu@Uganda
E2|What is the capital city of Tanzania?|Dodoma|Dar es Salaam|Arusha|Mwanza@Tanzania
E1|What is the capital city of Rwanda?|Kigali|Bujumbura|Goma|Mbarara@Rwanda
E1|Which famous river flows out of Lake Victoria at Jinja?|The Nile|The Congo|The Zambezi|The Tana@Jinja, Uganda
E1|What is the highest mountain in Africa?|Kilimanjaro|Mount Kenya|Mount Elgon|Table Mountain@Mount Kilimanjaro
E1|Which country is Mount Kilimanjaro in?|Tanzania|Kenya|Uganda|Ethiopia@Mount Kilimanjaro
E2|Uganda’s highest point, Margherita Peak, is in which mountains?|Rwenzori|Mount Elgon|Virunga|Moroto@Mount Stanley
E1|What is the largest lake in Africa?|Lake Victoria|Lake Tanganyika|Lake Malawi|Lake Turkana@Lake Victoria
E2|What is the deepest lake in Africa?|Lake Tanganyika|Lake Victoria|Lake Albert|Lake Kyoga@Lake Tanganyika
E1|Which three countries share Lake Victoria?|Uganda, Kenya, Tanzania|Uganda, Kenya, Rwanda|Kenya, Tanzania, Burundi|Uganda, Rwanda, Tanzania@Lake Victoria
E1|In which year did Uganda become independent?|1962|1957|1971|1986@Uganda
E2|In which year did Kenya become independent?|1963|1952|1970|1978@Kenya
E1|Who was the first president of Kenya?|Jomo Kenyatta|Daniel arap Moi|Mwai Kibaki|Tom Mboya@Jomo Kenyatta
E1|Who was the first president of Tanzania?|Julius Nyerere|Ali Hassan Mwinyi|Benjamin Mkapa|John Magufuli@Julius Nyerere
E2|Who was the first president of Uganda?|Edward Mutesa II|Milton Obote|Idi Amin|Yusuf Lule@President of Uganda
E1|Which bird is on the Ugandan flag?|Crowned crane|Eagle|Flamingo|Ostrich@Flag of Uganda
E1|What is in the middle of the Kenyan flag?|A shield and spears|A lion|A drum|A star@Flag of Kenya
E1|What does “safari” mean in Swahili?|Journey|Animal|Jungle|Hunter@Safari
E1|What does “simba” mean in Swahili?|Lion|Leopard|Elephant|Buffalo@Simba
E2|What is a “mamba” in Swahili?|Crocodile|Snake|Lizard|Hippo@wikt:mamba
E1|What does “twiga” mean in Swahili?|Giraffe|Zebra|Monkey|Rhino@wikt:twiga
E2|What does “kiboko” mean in Swahili?|Hippo|Buffalo|Crocodile|Warthog@wikt:kiboko
E1|What does “uhuru” mean?|Freedom|Victory|Work|Peace@Uhuru
E1|Kenya’s motto is “Harambee”. What does it mean?|All pull together|Never give up|One nation|God is great@Harambee
E1|In a Ugandan “rolex”, what is rolled up with the eggs?|A chapati|A pancake|A banana leaf|A pizza base@Rolex (food)
E1|What is matooke made from?|Green bananas|Cassava|Sweet potatoes|Yams@Matoke
E1|What flour do you need to make posho or ugali?|Maize flour|Wheat flour|Rice flour|Bean flour@Ugali
E1|Which giant animals do tourists trek to see in Bwindi forest?|Mountain gorillas|Elephants|White rhinos|Giraffes@Bwindi Impenetrable National Park
E1|Which Kenyan reserve is famous for the wildebeest migration?|Maasai Mara|Tsavo|Amboseli|Hell’s Gate@Maasai Mara
E1|What is M-Pesa?|Mobile money|A bus company|A radio station|A football club@M-Pesa
E2|What does the M in M-Pesa stand for?|Mobile|Money|Mombasa|Market@M-Pesa
E2|What does the name “boda boda” come from?|Border to border|Body to body|Bother bother|Board and go@Boda boda
E2|Zanzibar is most famous for which spice?|Cloves|Vanilla|Saffron|Mustard@Zanzibar
E1|Which ocean touches Kenya and Tanzania?|Indian Ocean|Atlantic Ocean|Pacific Ocean|Red Sea@Kenya
E1|Which line around the middle of the Earth passes through Uganda and Kenya?|The Equator|Tropic of Cancer|Tropic of Capricorn|Prime Meridian@Equator
E1|Which of these countries has no sea coast?|Uganda|Kenya|Tanzania|Somalia@Uganda
E1|The Kabaka is the king of which kingdom?|Buganda|Bunyoro|Tooro|Busoga@Kabaka of Buganda
E2|What is the title of the king of Bunyoro?|Omukama|Kabaka|Kyabazinga|Rwenzururu@Omukama of Bunyoro
E2|Idi Amin was removed from power in which year?|1979|1986|1971|1966@Idi Amin
E1|In which year did Yoweri Museveni become president?|1986|1979|1996|1971@Yoweri Museveni
E1|Who won Olympic marathon gold for Uganda in London in 2012?|Stephen Kiprotich|Joshua Cheptegei|Jacob Kiplimo|John Akii-Bua@Stephen Kiprotich
E2|John Akii-Bua won Uganda’s first Olympic gold in which event?|400 metres hurdles|Marathon|Boxing|100 metres@John Akii-Bua
E1|Which Kenyan woman won the Nobel Peace Prize after leading people to plant trees?|Wangari Maathai|Lupita Nyong’o|Martha Karua|Grace Ogot@Wangari Maathai
E1|“Queen of Katwe” is about a girl from Kampala who is brilliant at what?|Chess|Football|Singing|Boxing@Queen of Katwe
E2|Princess Elizabeth became Queen in 1952 while visiting which country?|Kenya|Uganda|South Africa|India@Treetops Hotel
E2|Where is the head office of the East African Community?|Arusha|Nairobi|Kampala|Kigali@East African Community
E1*|Which countries will host the Africa Cup of Nations in 2027?|Kenya, Uganda, Tanzania|Morocco, Egypt, Tunisia|Nigeria, Ghana, Benin|South Africa, Zambia, Malawi@2027 Africa Cup of Nations
E1|What is a matatu?|A minibus taxi|A drum|A fish stew|A market stall@Matatu
E1|What money do people use in Kenya?|Shilling|Franc|Rand|Pound@Kenyan shilling
E2|What money do people use in Rwanda?|Franc|Shilling|Birr|Kwacha@Rwandan franc
E1|Makerere is a famous what?|University|Airport|Waterfall|Football club@Makerere University
E2|Which Tanzanian park borders the Maasai Mara?|Serengeti|Selous|Mikumi|Ruaha@Serengeti National Park
A1|Which African country has the most people?|Nigeria|Egypt|Ethiopia|South Africa@Nigeria
A2|Which is the biggest country in Africa by land?|Algeria|DR Congo|Sudan|Egypt@Algeria
A1|What is the capital of Ethiopia?|Addis Ababa|Asmara|Djibouti|Khartoum@Ethiopia
A2|What is the capital of Nigeria?|Abuja|Lagos|Kano|Ibadan@Nigeria
A1|What is the capital of Egypt?|Cairo|Alexandria|Tripoli|Tunis@Egypt
A1|What is the capital of Ghana?|Accra|Kumasi|Lomé|Abidjan@Ghana
A2|Where is the head office of the African Union?|Addis Ababa|Nairobi|Cairo|Johannesburg@African Union
A1|How many years did Nelson Mandela spend in prison?|27|7|15|40@Nelson Mandela
A1|Who was South Africa’s first Black president?|Nelson Mandela|Thabo Mbeki|Desmond Tutu|Steve Biko@Nelson Mandela
A2|Victoria Falls is on which river?|Zambezi|Nile|Congo|Limpopo@Victoria Falls
A1|Lemurs live in the wild on which island?|Madagascar|Zanzibar|Mauritius|Seychelles@Lemur
A1|Which is the biggest hot desert in the world?|Sahara|Kalahari|Namib|Arabian@Sahara
A2|Which country defeated Italy at the Battle of Adwa in 1896?|Ethiopia|Libya|Egypt|Sudan@Battle of Adwa
A2|Mansa Musa, one of the richest men in history, was king of where?|Mali|Egypt|Ghana|Morocco@Mansa Musa
A2|Coffee plants first came from which country?|Ethiopia|Brazil|Colombia|Kenya@Coffea arabica
A1|What money do people use in South Africa?|Rand|Naira|Cedi|Pula@South African rand
A2|What money do people use in Ethiopia?|Birr|Shilling|Dinar|Franc@Ethiopian birr
A1|Injera, the big soft sour flatbread, is from which country?|Ethiopia|Morocco|Senegal|Zambia@Injera
L1*|Who is the president of the United States?|Donald Trump|Joe Biden|Barack Obama|Hillary Clinton@Donald Trump
L2*|Who is the vice president of the United States?|JD Vance|Kamala Harris|Mike Pence|Marco Rubio@JD Vance
L1*|Who is the president of Russia?|Vladimir Putin|Boris Yeltsin|Mikhail Gorbachev|Volodymyr Zelenskyy@President of Russia
L1*|Who is the president of China?|Xi Jinping|Kim Jong Un|Hu Jintao|Jackie Chan@Xi Jinping
L1*|Who is the prime minister of India?|Narendra Modi|Rahul Gandhi|Imran Khan|Indira Gandhi@Narendra Modi
L2*|Who is the prime minister of the United Kingdom?|Andy Burnham|Keir Starmer|Rishi Sunak|Boris Johnson@Prime Minister of the United Kingdom
L2*|Who is the president of France?|Emmanuel Macron|Nicolas Sarkozy|François Hollande|Marine Le Pen@President of France
L1*|Who is the president of Ukraine?|Volodymyr Zelenskyy|Vladimir Putin|Vitali Klitschko|Andriy Shevchenko@Volodymyr Zelenskyy
L1*|Who is the president of Kenya?|William Ruto|Uhuru Kenyatta|Raila Odinga|Mwai Kibaki@William Ruto
L1*|Who is the president of Tanzania?|Samia Suluhu Hassan|John Magufuli|Jakaya Kikwete|Julius Nyerere@Samia Suluhu Hassan
L1*|Who is the president of Rwanda?|Paul Kagame|Juvénal Habyarimana|Félix Tshisekedi|Pierre Nkurunziza@Paul Kagame
L1*|Who is the president of South Africa?|Cyril Ramaphosa|Jacob Zuma|Thabo Mbeki|Julius Malema@Cyril Ramaphosa
L2*|Who is the president of Nigeria?|Bola Tinubu|Goodluck Jonathan|Muhammadu Buhari|Olusegun Obasanjo@Bola Tinubu
L1*|Who is the King of the United Kingdom?|Charles III|William V|Edward VIII|George VI@Charles III
L1*|What is the name of the Pope?|Leo XIV|Francis|Benedict XVI|John Paul II@Pope Leo XIV
L2*|Pope Leo XIV was born in which country?|United States|Italy|Argentina|Poland@Pope Leo XIV
P1|Who came up with E = mc²?|Albert Einstein|Isaac Newton|Charles Darwin|Thomas Edison@Mass–energy equivalence
P2|In which country was Albert Einstein born?|Germany|United States|Austria|Russia@Albert Einstein
P1|Whose idea about gravity is linked to a falling apple?|Isaac Newton|Albert Einstein|Galileo Galilei|Archimedes@Isaac Newton
P1|Who is famous for inventing the telephone?|Alexander Graham Bell|Thomas Edison|Nikola Tesla|Henry Ford@Alexander Graham Bell
P1|Which inventor is most famous for the light bulb?|Thomas Edison|Alexander Graham Bell|James Watt|Michael Faraday@Thomas Edison
P1|Who made the first aeroplane flight, in 1903?|The Wright brothers|Neil Armstrong|Charles Lindbergh|Henry Ford@Wright brothers
P1|Which scientist is famous for the theory of evolution?|Charles Darwin|Isaac Newton|Louis Pasteur|Stephen Hawking@Charles Darwin
P2|Who discovered penicillin?|Alexander Fleming|Louis Pasteur|Marie Curie|Edward Jenner@Alexander Fleming
P2|Which woman won two Nobel Prizes for her work on radioactivity and new elements?|Marie Curie|Florence Nightingale|Rosa Parks|Mother Teresa@Marie Curie
P1|Who was the first person to walk on the Moon?|Neil Armstrong|Buzz Aldrin|Yuri Gagarin|John Glenn@Neil Armstrong
P2|Who was the first human in space?|Yuri Gagarin|Neil Armstrong|Buzz Aldrin|John Glenn@Yuri Gagarin
P2|Who invented the World Wide Web?|Tim Berners-Lee|Bill Gates|Steve Jobs|Mark Zuckerberg@Tim Berners-Lee
P1|Who painted the Mona Lisa?|Leonardo da Vinci|Michelangelo|Pablo Picasso|Vincent van Gogh@Mona Lisa
P1|Who wrote “Romeo and Juliet”?|William Shakespeare|Charles Dickens|Jane Austen|Chinua Achebe@Romeo and Juliet
P1|Who gave the “I Have a Dream” speech?|Martin Luther King Jr.|Malcolm X|Nelson Mandela|Barack Obama@I Have a Dream
P1|Who led India to independence using peaceful protest?|Mahatma Gandhi|Jawaharlal Nehru|Indira Gandhi|Dalai Lama@Mahatma Gandhi
P1|Which British prime minister led the country through most of the Second World War?|Winston Churchill|Margaret Thatcher|Tony Blair|Neville Chamberlain@Winston Churchill
P1|Florence Nightingale is famous for which work?|Nursing|Painting|Flying|Singing@Florence Nightingale
P1|Who started Microsoft with Paul Allen?|Bill Gates|Steve Jobs|Jeff Bezos|Elon Musk@Bill Gates
P1|Who started Facebook while at university?|Mark Zuckerberg|Bill Gates|Jack Ma|Larry Page@Mark Zuckerberg
P2|Who started Amazon?|Jeff Bezos|Elon Musk|Jack Ma|Warren Buffett@Jeff Bezos
P1|Which company did Steve Jobs help start?|Apple|Nokia|Samsung|Google@Steve Jobs
P2|In which country was Elon Musk born?|South Africa|United States|Canada|Australia@Elon Musk
P1|Barack Obama’s father was from which country?|Kenya|Uganda|Ghana|Nigeria@Barack Obama
P1|Who was the first president of the United States?|George Washington|Abraham Lincoln|John F. Kennedy|Thomas Jefferson@George Washington
P1|Cleopatra was the queen of where?|Egypt|Greece|Ethiopia|Rome@Cleopatra
P2|Which English king had six wives?|Henry VIII|Charles I|George III|Richard the Lionheart@Henry VIII
P2|“Things Fall Apart” was written by which Nigerian?|Chinua Achebe|Wole Soyinka|Chimamanda Adichie|Ben Okri@Things Fall Apart
P1|Who wrote the Harry Potter books?|J. K. Rowling|Roald Dahl|Stephen King|Enid Blyton@Harry Potter
H1|What did the Titanic hit before it sank?|An iceberg|A rock|A whale|Another ship@Titanic
H2|In which year did the Titanic sink?|1912|1945|1888|1969@Titanic
H1|In which year did the Second World War end?|1945|1918|1939|1962@World War II
H2|In which year did the First World War begin?|1914|1939|1900|1945@World War I
H2|The Berlin Wall came down in which year?|1989|1969|1999|1945@Berlin Wall
H1|The ancient pyramids of Giza are in which country?|Egypt|Mexico|Sudan|Iraq@Giza pyramid complex
H1|Julius Caesar was a leader of which ancient empire or republic?|Rome|Greece|Egypt|Persia@Julius Caesar
H2|Christopher Columbus reached the Americas in which year?|1492|1066|1776|1605@Christopher Columbus
W1|Which city has the Eiffel Tower?|Paris|London|Rome|Madrid@Eiffel Tower
W1|Which city has the Statue of Liberty?|New York|Paris|London|Los Angeles@Statue of Liberty
W1|The Taj Mahal is in which country?|India|Pakistan|Turkey|Egypt@Taj Mahal
W1|The Great Wall is in which country?|China|Japan|India|Russia@Great Wall of China
W1|Big Ben is in which city?|London|Paris|Dublin|New York@Big Ben
W1|The Colosseum is in which city?|Rome|Athens|Cairo|Paris@Colosseum
W1|The world’s tallest building, the Burj Khalifa, is in which city?|Dubai|Doha|Abu Dhabi|Shanghai@Burj Khalifa
W1|What is the highest mountain in the world?|Mount Everest|K2|Kilimanjaro|Mont Blanc@Mount Everest
W1|What is the largest ocean?|Pacific Ocean|Atlantic Ocean|Indian Ocean|Arctic Ocean@Pacific Ocean
W1|What is the biggest country in the world by land?|Russia|China|Canada|United States@Russia
W2|What is the smallest country in the world?|Vatican City|Monaco|Malta|Seychelles@Vatican City
W2*|Which country has the most people?|India|China|United States|Nigeria@India
W1|What is the capital of the United States?|Washington, D.C.|New York|Los Angeles|Chicago@Washington, D.C.
W2|What is the capital of Australia?|Canberra|Sydney|Melbourne|Perth@Canberra
W2|What is the capital of Canada?|Ottawa|Toronto|Vancouver|Montreal@Ottawa
W2|What is the capital of Brazil?|Brasília|Rio de Janeiro|São Paulo|Buenos Aires@Brasília
W2|What is the capital of Turkey?|Ankara|Istanbul|Antalya|Athens@Ankara
W1|What is the capital of Japan?|Tokyo|Kyoto|Beijing|Seoul@Tokyo
W1|What is the capital of China?|Beijing|Shanghai|Hong Kong|Tokyo@Beijing
W1|What is the capital of Germany?|Berlin|Munich|Vienna|Hamburg@Berlin
W1|What is the capital of Spain?|Madrid|Barcelona|Lisbon|Seville@Madrid
W1|Which country is shaped like a boot?|Italy|Spain|Greece|Portugal@Italian Peninsula
W1|Kangaroos live in the wild in which country?|Australia|South Africa|Brazil|India@Kangaroo
W1|Which continent is the coldest?|Antarctica|Europe|Asia|North America@Antarctica
W1|The giant statue of Christ the Redeemer looks over which city?|Rio de Janeiro|Rome|Jerusalem|Lisbon@Christ the Redeemer (statue)
W1|What money do people use in Japan?|Yen|Yuan|Won|Dollar@Japanese yen
W1|What money do people use in India?|Rupee|Ringgit|Dinar|Yen@Indian rupee
W2|What is the main language of Brazil?|Portuguese|Spanish|French|English@Brazil
W1|Sushi comes from which country?|Japan|China|Thailand|Korea@Sushi
W2|Which country gave the Statue of Liberty to the United States?|France|Britain|Italy|Germany@Statue of Liberty
S1|Which planet is closest to the Sun?|Mercury|Venus|Mars|Earth@Mercury (planet)
S2|Which is the hottest planet?|Venus|Mercury|Mars|Jupiter@Venus
S1|Which planet is called the Red Planet?|Mars|Jupiter|Venus|Saturn@Mars
S1|Which is the biggest planet?|Jupiter|Saturn|Neptune|Earth@Jupiter
S1|Which planet is famous for its bright rings?|Saturn|Mars|Venus|Mercury@Saturn
S1|H₂O is another name for what?|Water|Salt|Oxygen|Sugar@Water
S2|What is the chemical symbol for gold?|Au|Ag|Go|Gd@Gold
S1|Which gas do plants take in to make their food?|Carbon dioxide|Oxygen|Nitrogen|Helium@Photosynthesis
S2|Which gas makes up most of the air?|Nitrogen|Oxygen|Carbon dioxide|Hydrogen@Atmosphere of Earth
S1|What is the hardest natural material?|Diamond|Iron|Granite|Gold@Diamond
S2|What is the largest organ of the human body?|The skin|The liver|The brain|The lungs@Human skin
S2|What is the longest bone in the human body?|The thigh bone|The spine|The shin bone|The upper arm bone@Femur
S1|Which organ pumps blood around the body?|The heart|The liver|The kidneys|The lungs@Heart
S2|Which vitamin does your skin make in sunlight?|Vitamin D|Vitamin C|Vitamin A|Vitamin K@Vitamin D
S1|Which insect spreads malaria?|Mosquito|Tsetse fly|Housefly|Cockroach@Malaria
S2|The tsetse fly spreads which disease?|Sleeping sickness|Malaria|Cholera|Typhoid@Tsetse fly
S1|What force pulls things down to the ground?|Gravity|Electricity|Friction|Magnetism@Gravity
S1|At what temperature does water boil at sea level?|100 °C|50 °C|80 °C|150 °C@Boiling point
N1|Which is the fastest land animal?|Cheetah|Lion|Ostrich|Horse@Cheetah
N1|Which is the largest animal in the world?|Blue whale|African elephant|Great white shark|Hippo@Blue whale
N1|Which is the tallest animal in the world?|Giraffe|Elephant|Ostrich|Camel@Giraffe
N1|Which is the largest bird in the world?|Ostrich|Eagle|Marabou stork|Vulture@Common ostrich
N2|How many hearts does an octopus have?|3|1|2|8@Octopus
N1|How many legs does a spider have?|8|6|10|4@Spider
N1|How many legs does an insect have?|6|8|4|10@Insect
N1|What do we call a group of lions?|A pride|A herd|A pack|A swarm@Lion
N1|A whale is what kind of animal?|A mammal|A fish|A reptile|A shark@Whale
N1|What do we call a baby frog?|A tadpole|A cub|A chick|A calf@Tadpole
N2|Which is the only mammal that can truly fly?|The bat|The flying squirrel|The ostrich|The owl@Bat
N1|What do bees make?|Honey|Silk|Milk|Cotton@Honey bee
N2|What do pandas eat almost all the time?|Bamboo|Fish|Grass|Honey@Giant panda
F1|Which country won the 2026 men’s football World Cup?|Spain|Argentina|France|England@2026 FIFA World Cup
F1|Which country won the 2022 men’s football World Cup?|Argentina|France|Brazil|Germany@2022 FIFA World Cup
F1*|Which country has won the men’s World Cup the most times?|Brazil|Germany|Italy|Argentina@Brazil national football team
F1|Which country hosted the first World Cup in Africa, in 2010?|South Africa|Nigeria|Egypt|Morocco@2010 FIFA World Cup
F1*|Who holds the world record for the 100 metres?|Usain Bolt|Carl Lewis|Ferdinand Omanyala|Eliud Kipchoge@Usain Bolt
F2|In 2026, who became the first person to run an official marathon in under two hours?|Sabastian Sawe|Eliud Kipchoge|Kelvin Kiptum|Haile Gebrselassie@Marathon world record progression
F1|How many players does one football team have on the pitch?|11|9|10|12@Association football
F1|Cristiano Ronaldo plays for which country?|Portugal|Spain|Brazil|Argentina@Cristiano Ronaldo
F1|Which boxer was called “The Greatest”?|Muhammad Ali|Mike Tyson|Floyd Mayweather|Anthony Joshua@Muhammad Ali
F2|Muhammad Ali beat George Foreman in the “Rumble in the Jungle” in which country?|Zaire (DR Congo)|Uganda|Kenya|Nigeria@The Rumble in the Jungle
F1|How many rings are on the Olympic flag?|5|4|6|7@Olympic symbols
F1|Which city hosted the 2024 Summer Olympics?|Paris|Tokyo|London|Rio de Janeiro@2024 Summer Olympics
F2|Which city will host the 2028 Summer Olympics?|Los Angeles|Paris|Brisbane|Doha@2028 Summer Olympics
F1|Which football club is called “The Gunners”?|Arsenal|Chelsea|Liverpool|Everton@Arsenal F.C.
F1|Which football club is called “The Red Devils”?|Manchester United|Liverpool|AC Milan|Arsenal@Manchester United F.C.
F2|Who won the Premier League in the 2025–26 season?|Arsenal|Manchester City|Liverpool|Chelsea@2025–26 Premier League
F1|Which national football team is called the Harambee Stars?|Kenya|Tanzania|Uganda|Ghana@Kenya national football team
F2|Which national football team is called the Taifa Stars?|Tanzania|Kenya|Malawi|Zambia@Tanzania national football team
F1|Which national football team is called the Super Eagles?|Nigeria|Ghana|Cameroon|Senegal@Nigeria national football team
F2|Which national football team is called the Black Stars?|Ghana|Ivory Coast|Mali|Togo@Ghana national football team
F1|Which national football team is called Bafana Bafana?|South Africa|Zimbabwe|Zambia|Namibia@South Africa national soccer team
F1|Serena Williams was a star in which sport?|Tennis|Netball|Athletics|Swimming@Serena Williams
F1|Michael Jordan was a star in which sport?|Basketball|Boxing|Baseball|Football@Michael Jordan
F2|Lewis Hamilton is famous for which sport?|Formula One|Cricket|Rugby|Golf@Lewis Hamilton
M1|Who is called the “King of Pop”?|Michael Jackson|Elvis Presley|Prince|Stevie Wonder@Michael Jackson
M1|Which country was Bob Marley from?|Jamaica|Ethiopia|Trinidad|Ghana@Bob Marley
M1|Who sang “Waka Waka (This Time for Africa)”?|Shakira|Beyoncé|Rihanna|Angélique Kidjo@Waka Waka (This Time for Africa)
M1|Who sang “I Will Always Love You” in the film The Bodyguard?|Whitney Houston|Mariah Carey|Celine Dion|Tina Turner@I Will Always Love You
M2|Who wrote and first sang “I Will Always Love You”?|Dolly Parton|Whitney Houston|Diana Ross|Aretha Franklin@I Will Always Love You
M1|Which group sang “Dancing Queen”?|ABBA|Boney M.|The Bee Gees|The Beatles@Dancing Queen
M2|Which group had a Christmas hit with “Mary’s Boy Child – Oh My Lord”?|Boney M.|ABBA|Wham!|Westlife@Mary's Boy Child – Oh My Lord
M1|Who sings “All I Want for Christmas Is You”?|Mariah Carey|Whitney Houston|Beyoncé|Adele@All I Want for Christmas Is You
M2|Who sang “Last Christmas”?|Wham!|Boney M.|Boyz II Men|Backstreet Boys@Last Christmas
M2|Which singer had a big hit with “The Gambler”?|Kenny Rogers|Jim Reeves|Don Williams|Johnny Cash@The Gambler (song)
M1|Who sang “Sitya Loss”?|Eddy Kenzo|Jose Chameleone|Bebe Cool|Radio and Weasel@Sitya Loss
M1|Diamond Platnumz is from which country?|Tanzania|Kenya|Uganda|Nigeria@Diamond Platnumz
M1|Burna Boy is from which country?|Nigeria|Ghana|South Africa|Kenya@Burna Boy
M2|Who sang “Pata Pata”?|Miriam Makeba|Brenda Fassie|Yvonne Chaka Chaka|Cesária Évora@Pata Pata
M2|Lucky Dube was a star of which kind of music?|Reggae|Rumba|Jazz|Rock@Lucky Dube
M2|Philly Lutaaya, who sang “Born in Africa”, was from which country?|Uganda|Kenya|Tanzania|Congo@Philly Lutaaya
M1|In “The Lion King”, what is the name of the lion cub who becomes king?|Simba|Mufasa|Scar|Nala@The Lion King
M1|“Black Panther” is the king of which made-up country?|Wakanda|Zamunda|Narnia|Agrabah@Black Panther (film)
M2|In “Coming to America”, Eddie Murphy is a prince from where?|Zamunda|Wakanda|Zanzibar|Zululand@Coming to America
M1|Which actor plays Mr Bean?|Rowan Atkinson|Jim Carrey|Charlie Chaplin|Eddie Murphy@Mr. Bean
M1|What is James Bond’s number?|007|001|911|700@James Bond
M1|What is Spider-Man’s real name?|Peter Parker|Bruce Wayne|Clark Kent|Tony Stark@Spider-Man
M1|The Beatles were from which country?|England|United States|Australia|Ireland@The Beatles
B1|In which town was Jesus born?|Bethlehem|Nazareth|Jerusalem|Jericho@Nativity of Jesus
B1|Which angel told Mary she would have a son?|Gabriel|Michael|Raphael|Lucifer@Annunciation
B1|Which three gifts did the wise men bring?|Gold, frankincense, myrrh|Gold, silver, bronze|Bread, fish, wine|Milk, honey, oil@Biblical Magi
B1|Who built the ark?|Noah|Moses|Abraham|Joseph@Noah's Ark
B1|Who defeated Goliath?|David|Samson|Saul|Joshua@Goliath
B1|Who was swallowed by a big fish?|Jonah|Job|Peter|Elijah@Jonah
B1|Whose brothers sold him to traders bound for Egypt?|Joseph|Moses|Benjamin|Isaac@Joseph (Genesis)
B1|Who led the Israelites out of Egypt?|Moses|David|Abraham|Solomon@Moses
B1|What is the first book of the Bible?|Genesis|Exodus|Psalms|Matthew@Book of Genesis
B1|What is the last book of the Bible?|Revelation|Malachi|Acts|Jude@Book of Revelation
B1|How many apostles did Jesus choose?|12|7|10|40@Apostles in the New Testament
B1|Who betrayed Jesus for silver?|Judas Iscariot|Peter|Thomas|Pontius Pilate@Judas Iscariot
B1|Who denied Jesus three times before the rooster crowed?|Peter|John|Judas|Andrew@Denial of Peter
B1|Who was thrown into the lions’ den?|Daniel|David|Elijah|Paul@Daniel in the lions' den
B1|Whose strength was in his hair?|Samson|Goliath|Solomon|Esau@Samson
B1|Which king was famous for his wisdom?|Solomon|Saul|Herod|Ahab@Solomon
B1|Which king wanted to kill the baby Jesus?|Herod|David|Pharaoh|Caesar@Massacre of the Innocents
B2|To which country did Mary and Joseph escape with the baby Jesus?|Egypt|Ethiopia|Syria|Babylon@Flight into Egypt
B1|Which short man climbed a tree to see Jesus?|Zacchaeus|Bartimaeus|Nicodemus|Lazarus@Zacchaeus
B2|In which town did Jesus turn water into wine?|Cana|Bethany|Nazareth|Capernaum@Marriage at Cana
B2|What did John the Baptist eat in the wilderness?|Locusts and honey|Bread and fish|Figs and milk|Manna@John the Baptist
B2|“Silent Night” was first written in which language?|German|English|Latin|French@Silent Night
B1|What colour is Rudolph the reindeer’s nose?|Red|Green|Gold|Blue@Rudolph the Red-Nosed Reindeer
B2|In “The Twelve Days of Christmas”, what comes on the first day?|A partridge in a pear tree|Two turtle doves|Five gold rings|Three French hens@The Twelve Days of Christmas (song)
B1|Boxing Day is on which date?|26 December|24 December|31 December|1 January@Boxing Day
B1|Ramadan is a month of what?|Fasting|Dancing|Sleeping|Harvesting@Ramadan
B1|Which city do Muslims face when they pray?|Mecca|Medina|Jerusalem|Cairo@Qibla
K1|Chocolate is made from what?|Cocoa beans|Coffee beans|Sugar beets|Groundnuts@Chocolate
K1|Raisins are dried what?|Grapes|Plums|Dates|Mangoes@Raisin
K2|Mutton is the meat of which animal?|Sheep|Cow|Pig|Rabbit@Lamb and mutton
K1|Pizza as we know it comes from which country?|Italy|United States|France|Greece@Pizza
K1|What does “nyama choma” mean?|Roasted meat|Fried fish|Hot pepper|Cold drink@Nyama choma
K2|Vanilla pods grow on which kind of plant?|An orchid|A palm tree|A sugar cane|A cactus@Vanilla
K1|Guacamole is made mostly from which fruit?|Avocado|Mango|Banana|Pawpaw@Guacamole
T1|What does WWW stand for?|World Wide Web|World Web Work|Wide World Web|Web Wide World@World Wide Web
T1|What does UN stand for?|United Nations|Universal Network|Union of Nations|United News@United Nations
T2|What does SMS stand for?|Short Message Service|Send Me Something|Simple Mail System|Small Message Sender@SMS
T2|What does ATM stand for?|Automated teller machine|Any time money|Account transfer machine|Automatic ticket maker@Automated teller machine
T2|What is 7 × 8?|56|54|63|48@
T1|How many sides does a hexagon have?|6|5|7|8@Hexagon
T2|In Roman numerals, what is L?|50|100|5|500@Roman numerals
T1|How many zeros are there in one million?|6|5|7|9@1,000,000
T1|Which month has the fewest days?|February|April|June|January@February
T1|Which colour do you get when you mix blue and yellow paint?|Green|Purple|Orange|Brown@Green
`);
/* ---------- number questions for Bean Poker ----------  question | answer | unit | what to say after @ page   (years have the unit "year") */
const nums = L(`
How many bones does an adult human have?|206|bones|Babies are born with more. Some join together as we grow.@Human skeleton
How many teeth are in a full adult set?|32|teeth|That includes the four wisdom teeth.@Human tooth
How many hours are there in one week?|168|hours|24 hours, seven times.@
How many minutes are there in one day?|1440|minutes|24 times 60.@
How many keys does a full-size piano have?|88|keys|52 are white and 36 are black.@Piano
How many countries in Africa are members of the United Nations?|54|countries|South Sudan was the last to join, in 2011.@Africa
How many countries are members of the United Nations?|193|countries|South Sudan was the last to join.@Member states of the United Nations
How many small squares are on a chessboard?|64|squares|8 rows of 8.@Chessboard
How high is Kilimanjaro, in metres?|5895|metres|The highest mountain in Africa.@Mount Kilimanjaro
How high is Mount Everest, in metres?|8849|metres|The highest mountain above sea level.@Mount Everest
How high is Mount Kenya, in metres?|5199|metres|The second highest mountain in Africa.@Mount Kenya
How high is Margherita Peak in the Rwenzori, in metres?|5109|metres|Uganda’s highest point, and it has ice on it.@Mount Stanley
How many countries share the River Nile and the rivers that feed it?|11|countries|Uganda, Kenya and Tanzania are three of them.@Nile
In which year did a person first walk on the Moon?|1969|year|Neil Armstrong, on 20 July.@Apollo 11
In which year did the Titanic sink?|1912|year|On its very first trip.@Titanic
In which year did the first iPhone go on sale?|2007|year|M-Pesa started in Kenya in the same year.@IPhone (1st generation)
In which year did Facebook start?|2004|year|It began for students at Harvard.@Facebook
In which year did YouTube start?|2005|year|The first video was filmed at a zoo.@YouTube
In which year did Makerere University start?|1922|year|It began as a technical school.@Makerere University
In which year were the Uganda Martyrs made saints?|1964|year|By Pope Paul VI, in Rome.@Uganda Martyrs
In which year did Nelson Mandela walk out of prison?|1990|year|After 27 years.@Nelson Mandela
In which year was the first football World Cup?|1930|year|Uruguay hosted it and won it.@1930 FIFA World Cup
In which year did the Wright brothers first fly an aeroplane?|1903|year|The first flight lasted 12 seconds.@Wright brothers
In which year did Alexander Graham Bell patent the telephone?|1876|year|His first words were to his assistant, Mr Watson.@Alexander Graham Bell
In which year was Queen Elizabeth II crowned?|1953|year|She became Queen the year before, while in Kenya.@Coronation of Elizabeth II
In which year did the Suez Canal open?|1869|year|It joins the Mediterranean to the Red Sea.@Suez Canal
In which year did Idi Amin take power in Uganda?|1971|year|He ruled until 1979.@Idi Amin
In which year did Ghana become independent?|1957|year|Kwame Nkrumah led the country.@Ghana
In which year was Wangari Maathai given the Nobel Peace Prize?|2004|year|She was the first African woman to win it.@Wangari Maathai
How many books are in the Protestant Bible?|66|books|39 in the Old Testament and 27 in the New.@Protestant Bible
How many psalms are in the Book of Psalms?|150|psalms|The shortest is Psalm 117.@Psalms
The Bible says Methuselah lived for how many years?|969|years|The longest life in the Bible.@Methuselah
How many chapters are in the Book of Genesis?|50|chapters|From the creation to the death of Joseph.@Book of Genesis
How many wives does the Bible say King Solomon had?|700|wives|And 300 concubines as well.@Solomon
How long is a marathon, to the nearest kilometre?|42|km|Exactly 42.195 km.@Marathon
How many Olympic gold medals did swimmer Michael Phelps win?|23|gold medals|More than anyone else in history.@Michael Phelps
How tall is the Burj Khalifa in Dubai, in metres?|828|metres|The tallest building in the world.@Burj Khalifa
How tall is the Eiffel Tower, in metres?|330|metres|It is a few millimetres taller on hot days.@Eiffel Tower
About how many months is an elephant pregnant?|22|months|The longest of any land animal.@African bush elephant
How many bones are in a giraffe’s neck?|7|bones|The same number as in yours.@Giraffe
How many legs does a crab have, counting the claws?|10|legs|Crabs belong to a group called “ten feet”.@Decapod
How many eyes does a honey bee have?|5|eyes|Two big ones and three tiny ones on top.@Bee
About how many minutes does sunlight take to reach Earth?|8|minutes|About 8 minutes and 20 seconds.@Sunlight
About how far away is the Moon, in kilometres?|384400|km|Thirty Earths would fit in the gap.@Lunar distance
How many elements are in the periodic table?|118|elements|The first is hydrogen.@Periodic table
How many chromosomes are in a normal human cell?|46|chromosomes|23 from each parent.@Chromosome
How many ribs does a person usually have?|24|ribs|12 pairs. Men and women have the same.@Rib cage
How many countries share a border with Tanzania?|8|countries|Kenya, Uganda, Rwanda, Burundi, DR Congo, Zambia, Malawi and Mozambique.@Tanzania
How many stars are on the flag of the United States?|50|stars|One for every state.@Flag of the United States
How old was Nelson Mandela when he became president?|75|years old|He was 95 when he died.@Nelson Mandela
How many dots are there on two dice, all sides added up?|42|dots|21 on each one.@Dice
Christmas Day is which day of the year, counting from 1 January?|359|th day|In a leap year it is the 360th.@December 25
If you got every gift in “The Twelve Days of Christmas”, how many would you have?|364|gifts|Almost one for every day of the year.@The Twelve Days of Christmas (song)
How many years was Elizabeth II queen?|70|years|The longest of any British king or queen.@Elizabeth II
How many big fish did the disciples catch in John chapter 21?|153|fish|And the net did not tear.@Miraculous catch of fish
How many teams played in the 2026 football World Cup?|48|teams|It used to be 32.@2026 FIFA World Cup
How many matches were played at the 2026 football World Cup?|104|matches|In the United States, Mexico and Canada.@2026 FIFA World Cup
How many islands are in the Ssese Islands on Lake Victoria?|84|islands|About half of them have people living on them.@Ssese Islands
How many players are in a rugby union team on the pitch?|15|players|Rugby sevens has only 7.@Rugby union
How many letters are in the word “supercalifragilisticexpialidocious”?|34|letters|From the film Mary Poppins.@Supercalifragilisticexpialidocious
How many kilometres an hour did Usain Bolt reach at his fastest?|44|km/h|44.72 km/h, in Berlin in 2009.@Usain Bolt
How many steps are there in one kilometre if each step is exactly 50 cm?|2000|steps|Now you know how long it takes to walk home.@
`);
/* ---------- Two Liars, One Genius ----------  question | the true answer @ page */
const explain = L(`
What does the name “Nairobi” mean?|It comes from the Maasai words for “cool water”, after the river there.@Nairobi
How did Kampala get its name?|From the impala. The British called it the hill of the impala, and in Luganda that became Kampala.@Kampala
What does the name “Entebbe” come from?|It means “seat” in Luganda. A chief used to sit there to judge cases.@Entebbe
What does the name “Jinja” mean?|It means “rock” or “stone”. Rocks by the river made it a good place to cross.@Jinja, Uganda
What does the name “Addis Ababa” mean?|It means “new flower” in Amharic.@Addis Ababa
What does the name “Dar es Salaam” mean?|It comes from Arabic and means “home of peace”.@Dar es Salaam
What does the name “Serengeti” come from?|From a Maasai word for a place where the land goes on forever.@Serengeti
How did Cameroon get its name?|From the Portuguese word for shrimps. Sailors found lots of them in a river there.@Cameroon
What does the name “Sierra Leone” mean?|It means “lion mountains”. Portuguese sailors named it.@Sierra Leone
How did Tanzania get its name?|By joining two names together: Tanganyika and Zanzibar.@Tanzania
What did the word “mzungu” first mean?|Someone who wanders around without stopping.@Mzungu
Where does the word “Swahili” come from?|From the Arabic word for “coasts”. It is the language of the coast people.@Swahili language
How did the street food “rolex” get its name?|From “rolled eggs”. Say it fast and it sounds like rolex.@Rolex (food)
Why are flamingos pink?|Because of their food. The colour comes from the tiny plants and shrimps they eat.@Flamingo
Why do elephants flap their big ears?|To cool down. The moving air cools the blood in their ears.@Elephant
How do honey bees tell each other where the flowers are?|They dance. The direction and length of the dance show the way.@Waggle dance
Why does cutting onions make you cry?|The onion lets out a gas that stings your eyes, so your eyes make tears to wash it away.@Onion
What does “hippopotamus” mean?|It means “river horse” in Greek.@Hippopotamus
What does “dinosaur” mean?|It means “terrible lizard” in Greek.@Dinosaur
What does “orangutan” mean?|It means “person of the forest” in Malay.@Orangutan
What does “karate” mean?|It means “empty hand” in Japanese, because you fight without weapons.@Karate
What does “karaoke” mean?|It means “empty orchestra” in Japanese.@Karaoke
Where does the word “robot” come from?|From a Czech word for forced work. It was first used in a play in 1920.@Robot
Where does the word “muscle” come from?|From the Latin for “little mouse”, because a moving muscle looks like one.@wikt:muscle
How did the sandwich get its name?|From an English lord, the Earl of Sandwich, who liked his meat between slices of bread.@Sandwich
Where does the word “boycott” come from?|From Captain Boycott, a land agent in Ireland whom everybody refused to work with.@Charles Boycott
Where does the word “volcano” come from?|From Vulcan, the Roman god of fire.@Volcano
How did January get its name?|From Janus, the Roman god with two faces. One looks back and one looks forward.@January
Why is it called “Boxing Day”?|Because of Christmas boxes: gifts or money given to workers and the poor.@Boxing Day
Why do people write “Xmas” with an X?|X is the first letter of Christ in Greek.@Xmas
Where does the name “Santa Claus” come from?|From Sinterklaas, the Dutch name for Saint Nicholas.@Santa Claus
How did the teddy bear get its name?|From US president Teddy Roosevelt, who refused to shoot a bear that was tied up.@Teddy bear
How did Bluetooth get its name?|From a Viking king called Harald Bluetooth, who joined people together.@Bluetooth
Where does the name “Google” come from?|From “googol”, the number 1 followed by 100 zeros. They spelled it wrong.@Google
Where does the name “Nike” come from?|From Nike, the Greek goddess of victory.@Nike, Inc.
How did the marathon race get its name?|From a Greek messenger who is said to have run from the town of Marathon to Athens with news of a victory.@Marathon
Where does the name “Lego” come from?|From the Danish words “leg godt”, which mean “play well”.@Lego
Why was Nelson Mandela called “Madiba”?|It is the name of his clan.@Nelson Mandela
What does Mandela’s birth name “Rolihlahla” mean?|It means “pulling the branch of a tree”, or troublemaker.@Nelson Mandela
What is the little dot over the letter i called?|It is called a tittle.@Tittle
What do you call a group of flamingos?|It is called a flamboyance.@Flamingo
What do you call a group of owls?|It is called a parliament.@List of animal names
What do you call a group of giraffes?|It is called a tower.@List of animal names
Why do cats have whiskers?|To feel their way. Whiskers tell a cat what is close, even in the dark.@Whiskers
Why do camels have humps?|They are full of fat, which the camel uses for energy when there is no food.@Camel
`);
/* ---------- Dodgy Dealer ----------  T or F | what the dealer sells | the truth @ page */
const claims = L(`
T|An octopus has three hearts.|Two pump blood to the gills and one to the rest of the body.@Octopus
T|A banana is a berry, but a strawberry is not.|That is how plant scientists sort them.@Berry (botany)
T|Peanuts are not really nuts.|They are in the same family as beans and peas.@Peanut
T|An ostrich’s eye is bigger than its brain.|Each eye is about 5 cm across.@Common ostrich
T|Butterflies taste with their feet.|They land on a leaf to find out if it is good for their eggs.@Butterfly
T|The Eiffel Tower gets taller on a hot day.|Metal grows a little when it is warm. It gains a few millimetres.@Eiffel Tower
T|On Venus, a day is longer than a year.|It spins that slowly.@Venus
T|Uganda is on the Equator, but it has mountains with ice on top.|The Rwenzori Mountains. The ice is melting fast.@Rwenzori Mountains
T|Nile perch did not live in Lake Victoria until people put them there.|They were added in the 1950s.@Nile perch
T|Male seahorses are the ones that get pregnant.|The female puts her eggs in his pouch.@Seahorse
T|Goats have pupils shaped like rectangles.|It helps them see danger all around.@Goat
T|A crocodile cannot stick its tongue out.|A piece of skin holds it down.@Crocodile
T|A giraffe has the same number of neck bones as you.|Seven. Theirs are just very long.@Giraffe
T|Sharks were on Earth before the dinosaurs.|By about 200 million years.@Shark
T|A tomato is a fruit.|It grows from a flower and has seeds inside.@Tomato
T|Sudan has more pyramids than Egypt.|More than 200 of them.@Nubian pyramids
T|The shortest war in history was in Zanzibar and lasted less than an hour.|It was in 1896, against Britain.@Anglo-Zanzibar War
T|Lake Victoria is bigger than Rwanda and Burundi put together.|It is one of the biggest lakes in the world.@Lake Victoria
T|John Akii-Bua of Uganda was the first man to run the 400 metres hurdles in under 48 seconds.|He did it at the 1972 Olympics, from the inside lane.@John Akii-Bua
T|Elizabeth became Queen while she was at a lodge in a tree in Kenya.|At Treetops, in 1952.@Treetops Hotel
T|Barack Obama has won a Grammy award.|He won two, for reading his own books aloud.@Barack Obama
T|Albert Einstein was asked to be president of Israel.|He said no, in 1952.@Albert Einstein
T|Muhammad Ali’s first name was Cassius.|He was born Cassius Clay and changed it in 1964.@Muhammad Ali
T|Bob Marley sang at Zimbabwe’s independence celebrations.|In 1980, in Harare.@Bob Marley
T|“Jingle Bells” was one of the first songs played in space.|Two astronauts played it in December 1965.@Jingle Bells
T|The Bible never says how many wise men there were.|It only names three gifts.@Biblical Magi
T|Christmas trees became a tradition in Germany.|From there they spread around the world.@Christmas tree
T|Arsenal once went a whole league season without losing.|In 2003–04. They are called the Invincibles.@The Invincibles (football)
T|Before he was president, Idi Amin was a boxing champion.|He was Uganda’s light heavyweight champion.@Idi Amin
T|Venus is hotter than Mercury, even though it is further from the Sun.|Its thick air keeps the heat in.@Venus
T|Bats are the only mammals that can truly fly.|Flying squirrels only glide.@Bat
T|Coffee was first grown from plants found in Ethiopia.|People tell a story about a goat herder who found it.@Coffea arabica
T|There are more than 40 languages spoken in Uganda.|English and Swahili are the official ones.@Languages of Uganda
T|The heart of a blue whale is as heavy as a big motorbike.|About 180 kg.@Blue whale
T|The first video ever put on YouTube was filmed at a zoo.|It is called “Me at the zoo”.@Me at the zoo
F|You can see the Great Wall of China from the Moon with your own eyes.|It is much too thin to see from that far.@Great Wall of China
F|Bats are blind.|All bats can see.@Bat
F|A goldfish forgets everything after three seconds.|They can remember for months.@Goldfish
F|Bulls get angry when they see the colour red.|They cannot see red well. The waving cloth is what they chase.@Bull
F|People only use ten percent of their brain.|We use all of it.@Ten percent of the brain myth
F|Ostriches hide their heads in the sand.|They lie flat, or bend down to turn their eggs.@Common ostrich
F|Mount Kilimanjaro is in Kenya.|It is in Tanzania. You can see it from Kenya.@Mount Kilimanjaro
F|Cracking your fingers gives you arthritis.|Studies have found no link.@Joint cracking
F|Einstein failed maths at school.|He was already very good at it as a boy.@Albert Einstein
F|Camels keep water in their humps.|The humps are full of fat.@Camel
F|Lake Victoria is the deepest lake in Africa.|Lake Tanganyika is much deeper.@Lake Tanganyika
F|Lagos is the capital of Nigeria.|It is Abuja, since 1991.@Abuja
F|The Sahara is the biggest desert in the world.|It is the biggest hot one. Antarctica is bigger, and it is a desert too.@Desert
F|Blood is blue until it touches the air.|It is always red.@Blood
F|If you shave hair, it grows back thicker.|It only feels rougher.@Shaving
F|A spider is an insect.|Insects have six legs. Spiders have eight.@Spider
F|Penguins live at the North Pole.|Nearly all wild penguins live in the southern half of the world.@Penguin
F|The River Nile flows from north to south.|It flows north, from East Africa to Egypt.@Nile
F|Nelson Mandela was president of South Africa for ten years.|He served one term of five years.@Nelson Mandela
F|The rolex you eat is named after the watch.|It comes from “rolled eggs”.@Rolex (food)
F|The Bible says Eve ate an apple.|It only says “fruit”.@Forbidden fruit
F|The Bible says Jesus was born on 25 December.|It gives no date.@Date of the birth of Jesus
F|“God helps those who help themselves” is in the Bible.|It is an old saying, not a Bible verse.@God helps those who help themselves
F|The Bible says “money is the root of all evil”.|It says “the love of money”.@Love of money
F|Coca-Cola invented Santa’s red suit.|He was drawn in red long before their adverts.@Santa Claus
F|Eating sugar makes children hyperactive.|Studies have found that it does not.@Sugar
F|Eliud Kipchoge was the first man to win an official marathon in under two hours.|Sabastian Sawe did it in London in 2026. Kipchoge’s famous run was not an official race.@Eliud Kipchoge
F|Elon Musk was born in the United States.|He was born in Pretoria, South Africa.@Elon Musk
F|Shakira is from Spain.|She is from Colombia.@Shakira
F|Rihanna is from Jamaica.|She is from Barbados.@Rihanna
F|Barack Obama was born in Kenya.|He was born in Hawaii. His father was Kenyan.@Barack Obama
F|Mother Teresa was born in India.|She was born in Skopje, in what is now North Macedonia.@Mother Teresa
F|The Mona Lisa hangs in a museum in Rome.|It is in the Louvre in Paris.@Mona Lisa
F|The Statue of Liberty was a gift from Britain.|It was a gift from France.@Statue of Liberty
F|Neil Armstrong was the first person in space.|That was Yuri Gagarin, eight years earlier.@Yuri Gagarin
F|Thomas Edison invented the telephone.|Alexander Graham Bell did.@Alexander Graham Bell
F|Tanzania is named after an old king called Tanza.|It is Tanganyika and Zanzibar joined together.@Tanzania
F|Sydney is the capital of Australia.|It is Canberra.@Canberra
F|A chameleon always turns the same colour as the thing it sits on.|Its colour changes mostly with its mood and the temperature.@Chameleon
F|Lightning never strikes the same place twice.|Tall buildings are hit many times a year.@Lightning strike
`);
/* ---------- Secret Twins ----------  each set is one round, so any word in it must have only one possible partner */
const pairs = {
  capitals: { name: 'Countries and capitals', e: '🏙️', list: L(`
    Uganda|Kampala
    Kenya|Nairobi
    Rwanda|Kigali
    Tanzania|Dodoma
    Ethiopia|Addis Ababa
    Egypt|Cairo
    Ghana|Accra
    Nigeria|Abuja
    Somalia|Mogadishu
    Zambia|Lusaka
    France|Paris
    England|London
    Italy|Rome
    Spain|Madrid
    Germany|Berlin
    Russia|Moscow
    China|Beijing
    Japan|Tokyo
    India|New Delhi
    Portugal|Lisbon
    Jamaica|Kingston
    Greece|Athens`) },
  babies: { name: 'Animals and their babies', e: '🐣', list: L(`
    Dog|Puppy
    Cat|Kitten
    Cow|Calf
    Sheep|Lamb
    Goat|Kid
    Horse|Foal
    Pig|Piglet
    Hen|Chick
    Duck|Duckling
    Lion|Cub
    Frog|Tadpole
    Butterfly|Caterpillar
    Goose|Gosling
    Swan|Cygnet
    Kangaroo|Joey
    Deer|Fawn
    Owl|Owlet`) },
  famous: { name: 'Famous people', e: '🌟', list: L(`
    Albert Einstein|E = mc²
    Isaac Newton|Gravity
    William Shakespeare|Romeo and Juliet
    Thomas Edison|The light bulb
    Alexander Graham Bell|The telephone
    The Wright brothers|The aeroplane
    Leonardo da Vinci|The Mona Lisa
    Neil Armstrong|The Moon
    Usain Bolt|100 metres
    Michael Jackson|Thriller
    Bob Marley|Reggae
    Bill Gates|Microsoft
    Mark Zuckerberg|Facebook
    Elon Musk|Tesla cars
    Nelson Mandela|Robben Island
    Muhammad Ali|Boxing
    Martin Luther King Jr.|“I have a dream”
    Charles Darwin|Evolution
    J. K. Rowling|Harry Potter
    Florence Nightingale|Nursing
    Wangari Maathai|Planting trees`) },
  bible: { name: 'Bible stories', e: '📖', list: L(`
    Adam|Eve
    Noah|The ark
    David|Goliath
    Samson|Delilah
    Moses|The Ten Commandments
    Jonah|The big fish
    Daniel|The lions’ den
    Cain|Abel
    Jacob|Esau
    Mary|Joseph
    Judas|30 pieces of silver
    Zacchaeus|The sycamore tree
    Solomon|Wisdom
    Joshua|The walls of Jericho
    Ruth|Naomi
    John the Baptist|The River Jordan
    The wise men|Gold and frankincense
    Abraham|Sarah`) },
  home: { name: 'Things that go together', e: '🧂', list: L(`
    Bread|Butter
    Salt|Pepper
    Cup|Saucer
    Lock|Key
    King|Queen
    Thunder|Lightning
    Needle|Thread
    Hammer|Nail
    Knife|Fork
    Shoes|Socks
    Bow|Arrow
    Fish|Chips
    Toothbrush|Toothpaste
    Pen|Paper
    Rice|Beans
    Doctor|Patient
    Bride|Groom
    Teacher|Pupil
    Broom|Dustpan
    Sun|Moon
    Bucket|Mop`) },
  places: { name: 'Countries and what they are famous for', e: '🗺️', list: L(`
    Egypt|The pyramids
    France|The Eiffel Tower
    India|The Taj Mahal
    China|The Great Wall
    Australia|Kangaroos
    Italy|Pizza
    Japan|Sushi
    Brazil|Samba
    Tanzania|Kilimanjaro
    Uganda|Mountain gorillas
    Kenya|The Maasai Mara
    Jamaica|Reggae
    United States|The Statue of Liberty
    England|Big Ben
    South Africa|Table Mountain
    Madagascar|Lemurs
    Ethiopia|Injera
    Netherlands|Tulips
    Nigeria|Nollywood
    Dubai|The Burj Khalifa`) }
};
/* ---------- Customs Check ----------  country | capital | money | main language | next door to | famous for | an honest thing to bring home */
const lands = L(`
Kenya|Nairobi|Shilling|Swahili and English|Uganda|The Maasai Mara|Kenyan tea@Kenya
Tanzania|Dodoma|Shilling|Swahili|Rwanda|Kilimanjaro and Zanzibar|Zanzibar cloves@Tanzania
Rwanda|Kigali|Franc|Kinyarwanda|Burundi|A thousand hills|A woven basket@Rwanda
Ethiopia|Addis Ababa|Birr|Amharic|Djibouti|Injera and coffee|Coffee beans@Ethiopia
Egypt|Cairo|Pound|Arabic|Libya|The pyramids|A papyrus picture@Egypt
Nigeria|Abuja|Naira|English|Cameroon|Afrobeats and Nollywood|A film collection@Nigeria
Ghana|Accra|Cedi|English|Togo|Cocoa and gold|Kente cloth@Ghana
Morocco|Rabat|Dirham|Arabic|Algeria|The Atlas Mountains|A leather bag@Morocco
Zambia|Lusaka|Kwacha|English|Zimbabwe|Victoria Falls|A copper bracelet@Zambia
United Kingdom|London|Pound|English|Ireland|Big Ben and the King|A tin of biscuits@United Kingdom
France|Paris|Euro|French|Belgium|The Eiffel Tower|A bottle of perfume@France
Italy|Rome|Euro|Italian|Austria|Pizza and the Colosseum|A bag of pasta@Italy
Germany|Berlin|Euro|German|Poland|Fast cars and football|A model car@Germany
Spain|Madrid|Euro|Spanish|Portugal|Real Madrid and Barcelona|A football shirt@Spain
United States|Washington, D.C.|Dollar|English|Mexico|Hollywood|Trainers@United States
Mexico|Mexico City|Peso|Spanish|Guatemala|Tacos|A big sombrero@Mexico
Brazil|Brasília|Real|Portuguese|Argentina|Football and carnival|A yellow football shirt@Brazil
Jamaica|Kingston|Dollar|English|No one. It is an island|Bob Marley and Usain Bolt|A reggae record@Jamaica
China|Beijing|Yuan|Mandarin|Mongolia|The Great Wall|A silk scarf@China
Japan|Tokyo|Yen|Japanese|No one. It is islands|Sushi and Mount Fuji|A paper fan@Japan
India|New Delhi|Rupee|Hindi and English|Nepal|The Taj Mahal|A box of spices@India
Turkey|Ankara|Lira|Turkish|Greece|Istanbul and kebabs|A woven rug@Turkey
Australia|Canberra|Dollar|English|No one. It is an island|Kangaroos|A toy koala@Australia
Canada|Ottawa|Dollar|English and French|The United States|Cold winters and maple syrup|Maple syrup@Canada
`);
/* what the smugglers are really hiding: silly, never anything nasty */
const loot = [
  ['🐓', 'Six live chickens'], ['🐐', 'A goat in a jumper'], ['🥟', '400 stolen samosas'], ['⌚', 'A coat full of fake watches'], ['🧀', 'One very smelly cheese'],
  ['🐒', 'A monkey wearing a wig'], ['🍌', 'A whole bunch of matooke'], ['🧦', '99 left socks'], ['🐊', 'A baby crocodile called Kevin'], ['🎺', 'A stolen vuvuzela'],
  ['🍗', 'Grandma’s Christmas chicken'], ['🦜', 'A parrot that knows secrets'], ['🐝', 'A box of angry bees'], ['👑', 'The king’s spare crown'], ['🍯', 'A bucket of somebody’s honey'],
  ['🎅', 'Santa’s other boots'], ['🐟', 'A Nile perch in a pillowcase'], ['🎁', 'Presents that say “not yours”'], ['🦃', 'The neighbour’s turkey'], ['🚽', 'A golden toilet seat']
];
window.PQ = { quiz, nums, explain, claims, pairs, lands, loot };
/* Dares for this lobby: anyone from 16 to 65 can do them sitting or standing where they are. Nothing risky, nothing embarrassing, nothing to buy. */
if (window.DARES) window.DARES.party = [
  'Sing one line of a Christmas song 🎄', 'Thank everyone as if you just won an Oscar 🏆', 'Say “Merry Christmas” in two languages', 'Read the next question like a TV news reader 📺',
  'Talk like a radio presenter until the next round 📻', 'Give the person on your left a compliment', 'Raise your glass and make a toast to whoever cooked 🥂', 'Offer to bring one person a drink 🥤',
  'Commentate on someone in this room like it is a football final ⚽', 'Say “she sells sea shells on the sea shore” three times, fast', 'Speak like a king or queen until the next round 👑', 'Make an animal sound until someone guesses it 🐘',
  'Name five towns in Uganda in ten seconds ⏱️', 'Name five books of the Bible in ten seconds ⏱️', 'Name five African countries that start with different letters ⏱️', 'Name three songs from before you were 10 years old 🎶',
  'Tell everyone your favourite Christmas memory', 'Tell your best joke. If nobody laughs, tell another', 'Clap a rhythm for everyone to copy 👏', 'Give a weather forecast for this room 🌦️',
  'Sell us the nearest object like a TV advert, for 15 seconds', 'Keep a straight face for 15 seconds while everyone tries to make you laugh 😐', 'Do your best Father Christmas laugh 🎅', 'Hum a song until someone guesses it 🎵',
  'Wish the oldest person here a happy Christmas in a fancy way', 'Ask the youngest person here for one piece of advice', 'Say something you are thankful for this year 🙏', 'Do your best impression of a goat 🐐',
  'Do your best impression of a taxi conductor calling for passengers 🚌', 'Pretend to answer the phone to the president 📞', 'Give everyone a thumbs up, one by one, very seriously 👍', 'Draw a bean in the air and sign it',
  'Say the months of the year backwards 📅', 'Count down from 20 to 1 in a whisper', 'Count to ten in Swahili, Luganda or any language that is not English', 'Let the room pick your nickname for the next round',
  'Speak only in a whisper until the next round 🤫', 'End every sentence with “my friend” until the next round', 'Say “beans” before everything you say until the next round 🫘', 'Describe your breakfast like a famous chef 👨‍🍳',
  'Do a drum roll on your knees before the next round starts 🥁', 'Make up a two-line poem about the person on your right', 'Give the room a wave like a president getting off a plane 👋', 'Tell us the best thing about the person who beat you',
  'Say who in the room would make the best detective, and why 🔎', 'Show us your best “I did not do it” face', 'Act surprised as if you just opened the best present ever 🎁', 'Act happy as if you just opened a present you do not like 🎁',
  'Dance with only your shoulders for ten seconds', 'Dance with only your hands for ten seconds', 'Start a Mexican wave 🌊', 'Shake hands with three people and introduce yourself with a new name',
  'Say one true thing and one lie about yourself. The room guesses 🤔', 'Spell your full name backwards', 'Tell us what you would do with one billion shillings 💰', 'Tell us the first thing you would do as president for a day',
  'Do the voice of a grandparent telling you to put on a jumper', 'Be the room’s waiter until the next round 🍽️', 'Pick someone and swap seats with them', 'Lead everyone in “We Wish You a Merry Christmas”, one line only 🎶'
];
})();
