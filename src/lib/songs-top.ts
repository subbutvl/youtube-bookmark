/**
 * The starter list, chosen by hand for how well known and loved the songs are: about 250 English, 150 Tamil and 100 Hindi songs;
 * 50 each in Malayalam, Telugu, Spanish and Korean; and 150 independent (non-film) songs across languages.
 * New songs go at the end: pressing "Add the starter list" again adds only the songs not saved yet.
 * One song per line: title | singers or band | year | language | genres | album or film | composer | Wikipedia article (when the name alone isn't enough).
 * Videos, covers, Spotify links and summaries are looked up after the import.
 */
export const TOP_SONGS_TEXT = `
# English
Bohemian Rhapsody|Queen|1975|en|rock|A Night at the Opera||
Imagine|John Lennon|1971|en|rock pop|Imagine||
Like a Rolling Stone|Bob Dylan|1965|en|rock folk|Highway 61 Revisited||
Hey Jude|The Beatles|1968|en|rock pop|||
Billie Jean|Michael Jackson|1983|en|pop rnb|Thriller||
Smells Like Teen Spirit|Nirvana|1991|en|rock|Nevermind||
Hotel California|Eagles|1977|en|rock|Hotel California||
Stairway to Heaven|Led Zeppelin|1971|en|rock|Led Zeppelin IV||
Respect|Aretha Franklin|1967|en|rnb|I Never Loved a Man the Way I Love You||
What's Going On|Marvin Gaye|1971|en|rnb|What's Going On||
Yesterday|The Beatles|1965|en|pop rock|Help!||
(I Can't Get No) Satisfaction|The Rolling Stones|1965|en|rock|||
Good Vibrations|The Beach Boys|1966|en|pop rock|||
Johnny B. Goode|Chuck Berry|1958|en|rock|||
Superstition|Stevie Wonder|1972|en|rnb|Talking Book||
Purple Rain|Prince|1984|en|rock rnb|Purple Rain||
Sweet Child o' Mine|Guns N' Roses|1987|en|rock metal|Appetite for Destruction||
Born to Run|Bruce Springsteen|1975|en|rock|Born to Run||
Let It Be|The Beatles|1970|en|rock pop|Let It Be||
A Change Is Gonna Come|Sam Cooke|1964|en|rnb|||
Heroes|David Bowie|1977|en|rock|"Heroes"||"Heroes" (David Bowie song)
Space Oddity|David Bowie|1969|en|rock|David Bowie||
Wonderwall|Oasis|1995|en|rock|(What's the Story) Morning Glory?||
Don't Look Back in Anger|Oasis|1996|en|rock|(What's the Story) Morning Glory?||
Creep|Radiohead|1992|en|rock indie|Pablo Honey||
Karma Police|Radiohead|1997|en|rock indie|OK Computer||
Under Pressure|Queen and David Bowie|1981|en|rock|Hot Space||
We Will Rock You|Queen|1977|en|rock|News of the World||
Don't Stop Me Now|Queen|1979|en|rock|Jazz||
Thriller|Michael Jackson|1983|en|pop|Thriller||
Beat It|Michael Jackson|1983|en|pop rock|Thriller||
Man in the Mirror|Michael Jackson|1988|en|pop rnb|Bad||
Smooth Criminal|Michael Jackson|1988|en|pop|Bad||
Like a Prayer|Madonna|1989|en|pop|Like a Prayer||
Every Breath You Take|The Police|1983|en|rock pop|Synchronicity||
With or Without You|U2|1987|en|rock|The Joshua Tree||
One|U2|1991|en|rock|Achtung Baby||One (U2 song)
Comfortably Numb|Pink Floyd|1979|en|rock|The Wall||
Wish You Were Here|Pink Floyd|1975|en|rock|Wish You Were Here||
Another Brick in the Wall|Pink Floyd|1979|en|rock|The Wall||
Gimme Shelter|The Rolling Stones|1969|en|rock|Let It Bleed||
Paint It Black|The Rolling Stones|1966|en|rock|||
Light My Fire|The Doors|1967|en|rock|The Doors||
Purple Haze|Jimi Hendrix|1967|en|rock|||
All Along the Watchtower|The Jimi Hendrix Experience|1968|en|rock|Electric Ladyland||
Layla|Derek and the Dominos|1970|en|rock blues|||
Tears in Heaven|Eric Clapton|1992|en|rock pop|||
Dream On|Aerosmith|1973|en|rock|Aerosmith||
I Don't Want to Miss a Thing|Aerosmith|1998|en|rock|Armageddon||
Back in Black|AC/DC|1980|en|rock metal|Back in Black||
Highway to Hell|AC/DC|1979|en|rock metal|Highway to Hell||
Enter Sandman|Metallica|1991|en|metal|Metallica||
Nothing Else Matters|Metallica|1992|en|metal|Metallica||
Paranoid|Black Sabbath|1970|en|metal|Paranoid||
Livin' on a Prayer|Bon Jovi|1986|en|rock|Slippery When Wet||
Don't Stop Believin'|Journey|1981|en|rock|Escape||
Africa|Toto|1982|en|rock pop|Toto IV||
Take On Me|a-ha|1985|en|pop elec|Hunting High and Low||
Sweet Dreams (Are Made of This)|Eurythmics|1983|en|pop elec|||
Girls Just Want to Have Fun|Cyndi Lauper|1983|en|pop|She's So Unusual||
Careless Whisper|George Michael|1984|en|pop|||
Total Eclipse of the Heart|Bonnie Tyler|1983|en|rock pop|Faster Than the Speed of Night||
I Will Always Love You|Whitney Houston|1992|en|pop rnb|The Bodyguard||
I Wanna Dance with Somebody (Who Loves Me)|Whitney Houston|1987|en|pop|Whitney||
My Heart Will Go On|Celine Dion|1997|en|pop|Titanic||
All I Want for Christmas Is You|Mariah Carey|1994|en|pop|Merry Christmas||
Hello|Adele|2015|en|pop|25||Hello (Adele song)
Someone Like You|Adele|2011|en|pop|21||
Rolling in the Deep|Adele|2010|en|pop rnb|21||
Halo|Beyoncé|2008|en|pop rnb|I Am... Sasha Fierce||
Crazy in Love|Beyoncé|2003|en|rnb pop|Dangerously in Love||
Umbrella|Rihanna|2007|en|pop rnb|Good Girl Gone Bad||
We Found Love|Rihanna|2011|en|pop elec|Talk That Talk||
Toxic|Britney Spears|2003|en|pop elec|In the Zone||
Bad Romance|Lady Gaga|2009|en|pop elec|The Fame Monster||
Shallow|Lady Gaga and Bradley Cooper|2018|en|pop rock|A Star Is Born||
Firework|Katy Perry|2010|en|pop|Teenage Dream||
Shake It Off|Taylor Swift|2014|en|pop|1989||
Love Story|Taylor Swift|2008|en|country pop|Fearless||
Anti-Hero|Taylor Swift|2022|en|pop|Midnights||
Shape of You|Ed Sheeran|2017|en|pop|÷||
Perfect|Ed Sheeran|2017|en|pop|÷||Perfect (Ed Sheeran song)
Thinking Out Loud|Ed Sheeran|2014|en|pop|x||
Uptown Funk|Mark Ronson feat. Bruno Mars|2014|en|pop rnb|Uptown Special||
Just the Way You Are|Bruno Mars|2010|en|pop|Doo-Wops & Hooligans||Just the Way You Are (Bruno Mars song)
Locked Out of Heaven|Bruno Mars|2012|en|pop|Unorthodox Jukebox||
Blinding Lights|The Weeknd|2019|en|pop elec|After Hours||
Starboy|The Weeknd feat. Daft Punk|2016|en|pop rnb|Starboy||
Get Lucky|Daft Punk feat. Pharrell Williams|2013|en|elec pop|Random Access Memories||
Happy|Pharrell Williams|2013|en|pop rnb|Despicable Me 2||Happy (Pharrell Williams song)
Bad Guy|Billie Eilish|2019|en|pop elec|When We All Fall Asleep, Where Do We Go?||
Levitating|Dua Lipa|2020|en|pop elec|Future Nostalgia||
As It Was|Harry Styles|2022|en|pop|Harry's House||
drivers license|Olivia Rodrigo|2021|en|pop|Sour||
Flowers|Miley Cyrus|2023|en|pop|Endless Summer Vacation||
Someone You Loved|Lewis Capaldi|2018|en|pop|Divinely Uninspired to a Hellish Extent||
Stay with Me|Sam Smith|2014|en|pop rnb|In the Lonely Hour||
Counting Stars|OneRepublic|2013|en|pop rock|Native||
Viva la Vida|Coldplay|2008|en|rock pop|Viva la Vida or Death and All His Friends||
Yellow|Coldplay|2000|en|rock indie|Parachutes||
Fix You|Coldplay|2005|en|rock|X&Y||
The Scientist|Coldplay|2002|en|rock|A Rush of Blood to the Head||
Mr. Brightside|The Killers|2003|en|rock indie|Hot Fuss||
Seven Nation Army|The White Stripes|2003|en|rock indie|Elephant||
Do I Wanna Know?|Arctic Monkeys|2013|en|rock indie|AM||
Somebody That I Used to Know|Gotye feat. Kimbra|2011|en|pop indie|Making Mirrors||
Radioactive|Imagine Dragons|2012|en|rock pop|Night Visions||
Believer|Imagine Dragons|2017|en|rock pop|Evolve||
In the End|Linkin Park|2001|en|rock metal|Hybrid Theory||
Numb|Linkin Park|2003|en|rock metal|Meteora||
Boulevard of Broken Dreams|Green Day|2004|en|rock punk|American Idiot||
Zombie|The Cranberries|1994|en|rock|No Need to Argue||
Losing My Religion|R.E.M.|1991|en|rock indie|Out of Time||
Everybody Hurts|R.E.M.|1992|en|rock|Automatic for the People||
Under the Bridge|Red Hot Chili Peppers|1992|en|rock|Blood Sugar Sex Magik||
Californication|Red Hot Chili Peppers|1999|en|rock|Californication||
Iris|Goo Goo Dolls|1998|en|rock|City of Angels||
Bitter Sweet Symphony|The Verve|1997|en|rock indie|Urban Hymns||
Ironic|Alanis Morissette|1995|en|rock pop|Jagged Little Pill||
Wannabe|Spice Girls|1996|en|pop|Spice||
I Want It That Way|Backstreet Boys|1999|en|pop|Millennium||
Complicated|Avril Lavigne|2002|en|pop rock|Let Go||
Hips Don't Lie|Shakira feat. Wyclef Jean|2006|en|latin pop|Oral Fixation, Vol. 2||
Waka Waka (This Time for Africa)|Shakira|2010|en|latin pop|||
Despacito|Luis Fonsi feat. Daddy Yankee|2017|es|latin pop|Vida||
Gangnam Style|Psy|2012|ko|pop elec|||
Dynamite|BTS|2020|en|pop|Be||Dynamite (BTS song)
Lose Yourself|Eminem|2002|en|hiphop|8 Mile||
Stan|Eminem feat. Dido|2000|en|hiphop|The Marshall Mathers LP||
In da Club|50 Cent|2003|en|hiphop|Get Rich or Die Tryin'||
California Love|2Pac feat. Dr. Dre|1995|en|hiphop|All Eyez on Me||
Gangsta's Paradise|Coolio feat. L.V.|1995|en|hiphop|Dangerous Minds||
Empire State of Mind|Jay-Z feat. Alicia Keys|2009|en|hiphop|The Blueprint 3||
Hey Ya!|Outkast|2003|en|hiphop pop|Speakerboxxx/The Love Below||
Alright|Kendrick Lamar|2015|en|hiphop|To Pimp a Butterfly||Alright (Kendrick Lamar song)
God's Plan|Drake|2018|en|hiphop|Scorpion||
Stronger|Kanye West|2007|en|hiphop elec|Graduation||Stronger (Kanye West song)
Old Town Road|Lil Nas X feat. Billy Ray Cyrus|2019|en|hiphop country|7||
See You Again|Wiz Khalifa feat. Charlie Puth|2015|en|hiphop pop|Furious 7||
No Diggity|Blackstreet feat. Dr. Dre|1996|en|rnb hiphop|Another Level||
No Scrubs|TLC|1999|en|rnb|FanMail||
Crazy|Gnarls Barkley|2006|en|rnb|St. Elsewhere||Crazy (Gnarls Barkley song)
Fallin'|Alicia Keys|2001|en|rnb|Songs in A Minor||
Lean on Me|Bill Withers|1972|en|rnb|Still Bill||
Ain't No Sunshine|Bill Withers|1971|en|rnb|Just As I Am||
Stand by Me|Ben E. King|1961|en|rnb|||
Ain't No Mountain High Enough|Marvin Gaye and Tammi Terrell|1967|en|rnb|||
I Heard It Through the Grapevine|Marvin Gaye|1968|en|rnb|||
Isn't She Lovely|Stevie Wonder|1976|en|rnb|Songs in the Key of Life||
I Just Called to Say I Love You|Stevie Wonder|1984|en|pop rnb|The Woman in Red||
(Sittin' On) The Dock of the Bay|Otis Redding|1968|en|rnb|||
I Will Survive|Gloria Gaynor|1978|en|rnb elec|||
Stayin' Alive|Bee Gees|1977|en|rnb elec|Saturday Night Fever||
How Deep Is Your Love|Bee Gees|1977|en|pop|Saturday Night Fever||
Dancing Queen|ABBA|1976|en|pop elec|Arrival||
September|Earth, Wind & Fire|1978|en|rnb|||
What a Wonderful World|Louis Armstrong|1967|en|jazz|||
Fly Me to the Moon|Frank Sinatra|1964|en|jazz|It Might as Well Be Swing||
My Way|Frank Sinatra|1969|en|jazz pop|My Way||
Feeling Good|Nina Simone|1965|en|jazz|I Put a Spell on You||
Take Five|The Dave Brubeck Quartet|1959|instr|jazz|Time Out||
Unchained Melody|The Righteous Brothers|1965|en|pop|||
Can't Help Falling in Love|Elvis Presley|1961|en|pop|Blue Hawaii||
Jailhouse Rock|Elvis Presley|1957|en|rock|||
Hound Dog|Elvis Presley|1956|en|rock|||
Rock Around the Clock|Bill Haley & His Comets|1954|en|rock|||
Great Balls of Fire|Jerry Lee Lewis|1957|en|rock|||
Be My Baby|The Ronettes|1963|en|pop|||
I Want to Hold Your Hand|The Beatles|1963|en|pop rock|||
Here Comes the Sun|The Beatles|1969|en|pop rock|Abbey Road||
Something|The Beatles|1969|en|rock pop|Abbey Road||Something (Beatles song)
Come Together|The Beatles|1969|en|rock|Abbey Road||
In My Life|The Beatles|1965|en|pop rock|Rubber Soul||
A Day in the Life|The Beatles|1967|en|rock|Sgt. Pepper's Lonely Hearts Club Band||
Blowin' in the Wind|Bob Dylan|1963|en|folk|The Freewheelin' Bob Dylan||
Knockin' on Heaven's Door|Bob Dylan|1973|en|rock folk|Pat Garrett & Billy the Kid||
The Sound of Silence|Simon & Garfunkel|1965|en|folk|Sounds of Silence||
Bridge over Troubled Water|Simon & Garfunkel|1970|en|folk pop|Bridge over Troubled Water||
Hallelujah|Leonard Cohen|1984|en|folk|Various Positions||
Hallelujah|Jeff Buckley|1994|en|rock folk|Grace||Hallelujah (Leonard Cohen song)
Fast Car|Tracy Chapman|1988|en|folk|Tracy Chapman||
Big Yellow Taxi|Joni Mitchell|1970|en|folk|Ladies of the Canyon||
Take Me Home, Country Roads|John Denver|1971|en|country folk|Poems, Prayers & Promises||
Jolene|Dolly Parton|1973|en|country|Jolene||
Ring of Fire|Johnny Cash|1963|en|country|||
Hurt|Johnny Cash|2002|en|country rock|American IV: The Man Comes Around||Hurt (Nine Inch Nails song)
Piano Man|Billy Joel|1973|en|pop rock|Piano Man||
Your Song|Elton John|1970|en|pop rock|Elton John||
Rocket Man|Elton John|1972|en|pop rock|Honky Château||
Tiny Dancer|Elton John|1971|en|pop rock|Madman Across the Water||
Dreams|Fleetwood Mac|1977|en|rock pop|Rumours||Dreams (Fleetwood Mac song)
Go Your Own Way|Fleetwood Mac|1977|en|rock|Rumours||
Free Fallin'|Tom Petty|1989|en|rock|Full Moon Fever||
Sultans of Swing|Dire Straits|1978|en|rock|Dire Straits||
Brothers in Arms|Dire Straits|1985|en|rock|Brothers in Arms||
Baba O'Riley|The Who|1971|en|rock|Who's Next||
You Really Got Me|The Kinks|1964|en|rock|||
London Calling|The Clash|1979|en|punk rock|London Calling||
Anarchy in the U.K.|Sex Pistols|1976|en|punk|Never Mind the Bollocks, Here's the Sex Pistols||
Blitzkrieg Bop|Ramones|1976|en|punk|Ramones||
Love Will Tear Us Apart|Joy Division|1980|en|rock indie|||
There Is a Light That Never Goes Out|The Smiths|1986|en|rock indie|The Queen Is Dead||
Just Like Heaven|The Cure|1987|en|rock indie|Kiss Me, Kiss Me, Kiss Me||
Enjoy the Silence|Depeche Mode|1990|en|elec rock|Violator||
Don't You (Forget About Me)|Simple Minds|1985|en|rock pop|The Breakfast Club||
Everybody Wants to Rule the World|Tears for Fears|1985|en|pop rock|Songs from the Big Chair||
Karma Chameleon|Culture Club|1983|en|pop|Colour by Numbers||
Never Gonna Give You Up|Rick Astley|1987|en|pop elec|Whenever You Need Somebody||
Eye of the Tiger|Survivor|1982|en|rock|Eye of the Tiger||
Jump|Van Halen|1983|en|rock|1984||Jump (Van Halen song)
The Final Countdown|Europe|1986|en|rock metal|The Final Countdown||
November Rain|Guns N' Roses|1992|en|rock|Use Your Illusion I||
Smoke on the Water|Deep Purple|1972|en|rock metal|Machine Head||
Born in the U.S.A.|Bruce Springsteen|1984|en|rock|Born in the U.S.A.||
No Woman, No Cry|Bob Marley and the Wailers|1974|en|reggae|Natty Dread||
Three Little Birds|Bob Marley and the Wailers|1977|en|reggae|Exodus||
Redemption Song|Bob Marley and the Wailers|1980|en|reggae folk|Uprising||
One Love|Bob Marley and the Wailers|1977|en|reggae|Exodus||One Love/People Get Ready
Sandstorm|Darude|1999|instr|elec|Before the Storm||
Titanium|David Guetta feat. Sia|2011|en|elec pop|Nothing but the Beat||
Chandelier|Sia|2014|en|pop|1000 Forms of Fear||
Wake Me Up|Avicii|2013|en|elec|True||Wake Me Up (Avicii song)
Lean On|Major Lazer and DJ Snake feat. MØ|2015|en|elec pop|Peace Is the Mission||
Closer|The Chainsmokers feat. Halsey|2016|en|elec pop|Collage||Closer (The Chainsmokers song)
Faded|Alan Walker|2015|en|elec|Different World||
Summertime Sadness|Lana Del Rey|2012|en|pop indie|Born to Die||
Royals|Lorde|2013|en|pop indie|Pure Heroine||
Pumped Up Kicks|Foster the People|2010|en|indie pop|Torches||
Take Me to Church|Hozier|2013|en|rock indie|Hozier||
Let Her Go|Passenger|2012|en|folk pop|All the Little Lights||
Ho Hey|The Lumineers|2012|en|folk|The Lumineers||
Little Lion Man|Mumford & Sons|2009|en|folk rock|Sigh No More||
Riptide|Vance Joy|2013|en|folk indie|Dream Your Life Away||
All of Me|John Legend|2013|en|pop rnb|Love in the Future||
Say You Won't Let Go|James Arthur|2016|en|pop|Back from the Edge||
Heat Waves|Glass Animals|2020|en|indie pop|Dreamland||
Stay|The Kid Laroi and Justin Bieber|2021|en|pop|F*ck Love 3: Over You||Stay (The Kid Laroi and Justin Bieber song)
Sorry|Justin Bieber|2015|en|pop elec|Purpose||Sorry (Justin Bieber song)
Señorita|Shawn Mendes and Camila Cabello|2019|en|pop latin|||Señorita (Shawn Mendes and Camila Cabello song)
Havana|Camila Cabello feat. Young Thug|2017|en|pop latin|Camila||

# Tamil
Chinna Chinna Aasai|Minmini|1992|ta|film|Roja|A. R. Rahman|
Kadhal Rojave|S. P. Balasubrahmanyam, Sujatha|1992|ta|film|Roja|A. R. Rahman|
Pudhu Vellai Mazhai|Unni Menon, Sujatha|1992|ta|film|Roja|A. R. Rahman|
Uyire Uyire|Hariharan, K. S. Chithra|1995|ta|film|Bombay|A. R. Rahman|
Kannalanae|K. S. Chithra|1995|ta|film|Bombay|A. R. Rahman|
Humma Humma|Remo Fernandes|1995|ta|film pop|Bombay|A. R. Rahman|
Muqabla Muqabla|Mano, Swarnalatha|1994|ta|film|Kadhalan|A. R. Rahman|
Urvasi Urvasi|A. R. Rahman, Suresh Peters, Shahul Hameed|1994|ta|film|Kadhalan|A. R. Rahman|
Ennavale Adi Ennavale|P. Unnikrishnan|1994|ta|film|Kadhalan|A. R. Rahman|
Kannukku Mai Azhagu|P. Unnikrishnan, P. Susheela|1993|ta|film|Pudhiya Mugam|A. R. Rahman|
Konjum Nilavu|K. S. Chithra|1993|ta|film|Thiruda Thiruda|A. R. Rahman|
Veerapandi Kottayile|Mano, K. S. Chithra, Unni Menon|1993|ta|film|Thiruda Thiruda|A. R. Rahman|
Nenjinile Nenjinile|S. Janaki|1998|ta|film|Uyire|A. R. Rahman|
Chaiyya Chaiyya (Thaiya Thaiya)|Palghat Sriram, Malgudi Subha|1998|ta|film|Uyire|A. R. Rahman|
Poongatrile|P. Unnikrishnan, Swarnalatha|1998|ta|film|Uyire|A. R. Rahman|
Mustafa Mustafa|A. R. Rahman|1996|ta|film|Kadhal Desam|A. R. Rahman|
Ottagathai Kattiko|S. P. Balasubrahmanyam, S. Janaki|1993|ta|film|Gentleman|A. R. Rahman|
Chikku Bukku Rayile|Suresh Peters, G. V. Prakash|1993|ta|film|Gentleman|A. R. Rahman|
Telephone Manipol|Hariharan, Harini|1996|ta|film|Indian|A. R. Rahman|
Akadanu Naanga|Swarnalatha|1996|ta|film|Indian|A. R. Rahman|
Pachai Nirame|Hariharan, Clinton Cerejo|2000|ta|film|Alaipayuthey|A. R. Rahman|
Snehithane|Sadhana Sargam, Srinivas|2000|ta|film|Alaipayuthey|A. R. Rahman|
Evano Oruvan|Swarnalatha|2000|ta|film|Alaipayuthey|A. R. Rahman|
Kadhal Sadugudu|S. P. Charan|2000|ta|film|Alaipayuthey|A. R. Rahman|
Munbe Vaa|Shreya Ghoshal, Naresh Iyer|2006|ta|film|Sillunu Oru Kaadhal|A. R. Rahman|
New York Nagaram|A. R. Rahman|2006|ta|film|Sillunu Oru Kaadhal|A. R. Rahman|
Vellai Pookal|A. R. Rahman|2002|ta|film|Kannathil Muthamittal|A. R. Rahman|
Sundari|Hariharan, Tippu, Srimathumitha|2002|ta|film|Kannathil Muthamittal|A. R. Rahman|
Oru Deivam Thantha Poove|P. Jayachandran, Chinmayi|2002|ta|film|Kannathil Muthamittal|A. R. Rahman|
Vennilave Vennilave|Hariharan, Sadhana Sargam|1997|ta|film|Minsara Kanavu|A. R. Rahman|
Ooh La La La|Mano, K. S. Chithra|1997|ta|film|Minsara Kanavu|A. R. Rahman|
Azhagana Ratchasiye|S. P. Balasubrahmanyam, Harini|1999|ta|film|Mudhalvan|A. R. Rahman|
Kurukku Siruthavale|Hariharan, Mahalakshmi Iyer|1999|ta|film|Mudhalvan|A. R. Rahman|
Shakalaka Baby|Vasundhara Das|1999|ta|film|Mudhalvan|A. R. Rahman|
Anbe Anbe|Hariharan, Anuradha Sriram|1998|ta|film|Jeans|A. R. Rahman|
Kannodu Kanbathellam|Nithyasree Mahadevan|1998|ta|film|Jeans|A. R. Rahman|
Poovukkul Olinthirukkum|Unni Krishnan, Sujatha|1998|ta|film|Jeans|A. R. Rahman|
Mannipaaya|A. R. Rahman, Shreya Ghoshal|2010|ta|film|Vinnaithaandi Varuvaayaa|A. R. Rahman|
Hosanna|Vijay Prakash, Suzanne D'Mello, Blaaze|2010|ta|film|Vinnaithaandi Varuvaayaa|A. R. Rahman|
Omana Penne|Benny Dayal, Kalyani Menon|2010|ta|film|Vinnaithaandi Varuvaayaa|A. R. Rahman|
Aaromale|Alphons Joseph|2010|ta|film|Vinnaithaandi Varuvaayaa|A. R. Rahman|
Kilimanjaro|Javed Ali, Chinmayi|2010|ta|film|Enthiran|A. R. Rahman|
Kadhal Anukkal|Vijay Prakash, Shreya Ghoshal|2010|ta|film|Enthiran|A. R. Rahman|
Irumbile Oru Irudhaiyam|A. R. Rahman, Kash n' Krissy|2010|ta|film|Enthiran|A. R. Rahman|
Usure Pogudhey|Karthik, Mohammed Irfan|2010|ta|film|Raavanan|A. R. Rahman|
Nenjukkul Peidhidum|Hariharan, Devan, Prashanthini|2008|ta|film|Vaaranam Aayiram|Harris Jayaraj|
Anjala|Karthik, Naresh Iyer, Prashanthini|2008|ta|film|Vaaranam Aayiram|Harris Jayaraj|
Mundhinam Parthene|Naresh Iyer, Prashanthini|2008|ta|film|Vaaranam Aayiram|Harris Jayaraj|
Ava Enna Enna|Karthik, Devan|2008|ta|film|Vaaranam Aayiram|Harris Jayaraj|
Oh Shanthi Shanthi|Clinton Cerejo|2008|ta|film|Vaaranam Aayiram|Harris Jayaraj|
Vaseegara|Bombay Jayashri|2001|ta|film|Minnale|Harris Jayaraj|
Azhagiya Theeye|Harish Raghavendra, Timmy|2001|ta|film|Minnale|Harris Jayaraj|
Venmathi Venmathiye|Roop Kumar Rathod|2001|ta|film|Minnale|Harris Jayaraj|
Ondra Renda|Bombay Jayashri|2003|ta|film|Kaakha Kaakha|Harris Jayaraj|
Uyirin Uyire|K. K., Suchitra|2003|ta|film|Kaakha Kaakha|Harris Jayaraj|
Paartha Mudhal Naale|Unni Menon, Bombay Jayashri|2006|ta|film|Vettaiyaadu Vilaiyaadu|Harris Jayaraj|
Suttum Vizhi|Sriram Parthasarathy, Bombay Jayashri|2005|ta|film|Ghajini|Harris Jayaraj|
Oru Maalai|Karthik|2005|ta|film|Ghajini|Harris Jayaraj|
Ilaya Nila|S. P. Balasubrahmanyam|1982|ta|film|Payanangal Mudivathillai|Ilaiyaraaja|
Raja Raja Chozhan|K. J. Yesudas|1987|ta|film|Rettai Vaal Kuruvi|Ilaiyaraaja|
Poongatru Puthithanathu|K. J. Yesudas|1979|ta|film|Moondram Pirai|Ilaiyaraaja|
Kanne Kalaimaane|K. J. Yesudas|1982|ta|film|Moondram Pirai|Ilaiyaraaja|
Sundari Kannal Oru Sethi|S. P. Balasubrahmanyam, S. Janaki|1991|ta|film|Thalapathi|Ilaiyaraaja|
Rakkamma Kaiya Thattu|S. P. Balasubrahmanyam, Swarnalatha|1991|ta|film|Thalapathi|Ilaiyaraaja|
Kaattukkuyilu|S. P. Balasubrahmanyam, K. J. Yesudas|1991|ta|film|Thalapathi|Ilaiyaraaja|
Chinna Thai Aval|S. Janaki|1991|ta|film|Thalapathi|Ilaiyaraaja|
Nila Athu Vanathu Mele|Ilaiyaraaja|1987|ta|film|Nayakan|Ilaiyaraaja|
Thenpandi Cheemayile|Ilaiyaraaja|1987|ta|film|Nayakan|Ilaiyaraaja|
Mandram Vandha|S. P. Balasubrahmanyam|1986|ta|film|Mouna Ragam|Ilaiyaraaja|
Nilaave Vaa|S. P. Balasubrahmanyam|1986|ta|film|Mouna Ragam|Ilaiyaraaja|
Oho Megam Vanthatho|S. Janaki|1986|ta|film|Mouna Ragam|Ilaiyaraaja|
Chinna Chinna Vanna Kuyil|S. Janaki|1986|ta|film|Mouna Ragam|Ilaiyaraaja|
Kanmani Anbodu Kadhalan|Kamal Haasan, S. Janaki|1991|ta|film|Guna|Ilaiyaraaja|
Sundhari Neeyum|Kamal Haasan, S. Janaki|1990|ta|film|Michael Madana Kama Rajan|Ilaiyaraaja|
Thendral Vanthu|Ilaiyaraaja, S. Janaki|1995|ta|film|Avatharam|Ilaiyaraaja|
Poo Malai Vaangi|K. J. Yesudas|1985|ta|film|Sindhu Bhairavi|Ilaiyaraaja|
Kalaivaniye|K. J. Yesudas|1985|ta|film|Sindhu Bhairavi|Ilaiyaraaja|
Paadariyen Padippariyen|K. S. Chithra|1985|ta|film|Sindhu Bhairavi|Ilaiyaraaja|
Ilamai Itho Itho|S. P. Balasubrahmanyam|1982|ta|film|Sakalakala Vallavan|Ilaiyaraaja|
En Iniya Pon Nilave|K. J. Yesudas|1980|ta|film|Moodu Pani|Ilaiyaraaja|
Pani Vizhum Malar Vanam|S. P. Balasubrahmanyam|1982|ta|film|Ninaivellam Nithya|Ilaiyaraaja|
Andhi Mazhai Pozhigirathu|S. P. Balasubrahmanyam, S. Janaki|1981|ta|film|Raja Paarvai|Ilaiyaraaja|
Valaiyosai|S. P. Balasubrahmanyam, Lata Mangeshkar|1988|ta|film|Sathyaa|Ilaiyaraaja|
Senthoora Poove|S. Janaki|1977|ta|film|16 Vayathinile|Ilaiyaraaja|
Naan Thedum Sevvandhi Poovithu|Ilaiyaraaja, S. Janaki|1986|ta|film|Dharma Pathini|Ilaiyaraaja|
Kaatrin Mozhi|Balram|2007|ta|film|Mozhi|Vidyasagar|
Malare Mounama|S. P. Balasubrahmanyam, S. Janaki|1995|ta|film|Karna|Vidyasagar|
Appadi Podu|K. K., Anuradha Sriram|2004|ta|film|Ghilli|Vidyasagar|
Ennai Thalatta Varuvala|Hariharan|1997|ta|film|Kadhalukku Mariyadhai|Ilaiyaraaja|
Kangal Irandal|James Vasanthan, Belly Raj, Deepa Miriam|2008|ta|film|Subramaniapuram|James Vasanthan|
Why This Kolaveri Di|Dhanush|2011|ta|film pop|3|Anirudh Ravichander|
Kannazhaga|Dhanush, Shruti Haasan|2012|ta|film|3|Anirudh Ravichander|
Po Nee Po|Mohit Chauhan|2012|ta|film|3|Anirudh Ravichander|
Vaathi Coming|Anirudh Ravichander, Gana Balachandar|2021|ta|film|Master|Anirudh Ravichander|
Arabic Kuthu|Anirudh Ravichander, Jonita Gandhi|2022|ta|film|Beast|Anirudh Ravichander|
Hukum|Anirudh Ravichander|2023|ta|film|Jailer|Anirudh Ravichander|
Kaavaalaa|Shilpa Rao, Anirudh Ravichander|2023|ta|film|Jailer|Anirudh Ravichander|
Ennodu Nee Irundhaal|Sid Sriram, Sunitha Sarathy|2015|ta|film|I|A. R. Rahman|
Pookkalae Sattru Oyivedungal|Haricharan, Shreya Ghoshal|2015|ta|film|I|A. R. Rahman|
Thalli Pogathey|Sid Sriram|2016|ta|film|Achcham Yenbadhu Madamaiyada|A. R. Rahman|
Maruvaarthai|Sid Sriram|2017|ta|film|Enai Noki Paayum Thota|Darbuka Siva|
Kannaana Kanney|Sid Sriram|2019|ta|film|Viswasam|D. Imman|
Rowdy Baby|Dhanush, Dhee|2018|ta|film pop|Maari 2|Yuvan Shankar Raja|
Enjoy Enjaami|Dhee, Arivu|2021|ta|pop folk||Santhosh Narayanan|
Megham Karukatha|Dhanush|2022|ta|film|Thiruchitrambalam|Anirudh Ravichander|
Thaai Kizhavi|Dhanush|2022|ta|film|Thiruchitrambalam|Anirudh Ravichander|
Kanave Kanave|Anirudh Ravichander|2012|ta|film|David|Anirudh Ravichander|
Neeye Oli|Shan Vincent de Paul, Navz-47|2021|ta|film hiphop|Sarpatta Parambarai|Santhosh Narayanan|
Aasa Kooda|Sai Abhyankkar, Sai Smriti|2024|ta|pop||Sai Abhyankkar|
Vaa Vaathi|Shweta Mohan|2023|ta|film|Vaathi|G. V. Prakash Kumar|
Yaaro Ivan|G. V. Prakash Kumar, Saindhavi|2013|ta|film|Udhayam NH4|G. V. Prakash Kumar|
Pirai Thedum|G. V. Prakash Kumar, Saindhavi|2011|ta|film|Mayakkam Enna|G. V. Prakash Kumar|
Oru Naalil|Yuvan Shankar Raja|2006|ta|film|Pudhupettai|Yuvan Shankar Raja|
Kadhal Valarthen|K. K.|2004|ta|film|Manmadhan|Yuvan Shankar Raja|
Idhu Varai|Andrea Jeremiah, Ajeesh|2010|ta|film|Goa|Yuvan Shankar Raja|
Mazhai Varudhu|K. J. Yesudas, K. S. Chithra|1995|ta|film|Raja Kaiya Vacha|Ilaiyaraaja|
Kaatre En Vaasal|P. Unnikrishnan, Kavita Krishnamurthy|2000|ta|film|Rhythm|A. R. Rahman|
Nadhiye Nadhiye|P. Unnikrishnan|2000|ta|film|Rhythm|A. R. Rahman|
Thanga Thamarai|S. P. Balasubrahmanyam|1997|ta|film|Minsara Kanavu|A. R. Rahman|
Ninaithu Ninaithu|K. K.|2004|ta|film|7G Rainbow Colony|Yuvan Shankar Raja|
Kanaa Kaanum Kaalangal|Harish Raghavendra, Madhumitha|2004|ta|film|7G Rainbow Colony|Yuvan Shankar Raja|
Nenjukulle|Shakthisree Gopalan|2013|ta|film|Kadal|A. R. Rahman|
Moongil Thottam|Abhay Jodhpurkar, Harini|2013|ta|film|Kadal|A. R. Rahman|
Mental Manadhil|A. R. Rahman, Jonita Gandhi|2015|ta|film|O Kadhal Kanmani|A. R. Rahman|
Vaan Varuvaan|Shashaa Tirupati|2017|ta|film|Kaatru Veliyidai|A. R. Rahman|
Azhagiye|Arjun Chandy, Haricharan, Jonita Gandhi|2017|ta|film|Kaatru Veliyidai|A. R. Rahman|
Ponni Nadhi|A. R. Rahman, A. R. Raihanah, Bamba Bakya|2022|ta|film|Ponniyin Selvan: I|A. R. Rahman|
Aga Naga|Shakthisree Gopalan|2023|ta|film|Ponniyin Selvan: II|A. R. Rahman|
Selfie Pulla|Vijay, Sunidhi Chauhan|2014|ta|film|Kaththi|Anirudh Ravichander|
Vaadi Pulla Vaadi|Hiphop Tamizha|2013|ta|hiphop|Hiphop Tamizha|Hiphop Tamizha|
Club Le Mabbu Le|Hiphop Tamizha|2012|ta|hiphop||Hiphop Tamizha|
Kannamma|Pradeep Kumar|2018|ta|film|Kaala|Santhosh Narayanan|
Neruppu Da|Arunraja Kamaraj|2016|ta|film|Kabali|Santhosh Narayanan|
Maaya Nadhi|Ananthu, Pradeep Kumar, Shweta Mohan|2016|ta|film|Kabali|Santhosh Narayanan|
Kaadhale Kaadhale|Govind Vasantha, Chinmayi|2018|ta|film|96|Govind Vasantha|
The Life of Ram|Pradeep Kumar|2018|ta|film|96|Govind Vasantha|
Adiye|Sid Sriram|2013|ta|film|Kadal|A. R. Rahman|
Chellamma|Anirudh Ravichander, Jonita Gandhi|2021|ta|film|Doctor|Anirudh Ravichander|
So Baby|Anirudh Ravichander, Ananthakrrishnan|2021|ta|film|Doctor|Anirudh Ravichander|
Pathala Pathala|Kamal Haasan|2022|ta|film|Vikram|Anirudh Ravichander|
Naan Pizhai|Ravi G, Shashaa Tirupati|2022|ta|film|Kaathuvaakula Rendu Kaadhal|Anirudh Ravichander|

Rasathi Unna|P. Jayachandran|1984|ta|film|Vaidehi Kathirunthal|Ilaiyaraaja|
Poove Sempoove|K. J. Yesudas|1988|ta|film|Solla Thudikuthu Manasu|Ilaiyaraaja|
Sakkarai Nilave|Harish Raghavendra|2002|ta|film|Youth|Mani Sharma|
Nee Partha Vizhigal|Vijay Yesudas, Shweta Mohan|2012|ta|film|3|Anirudh Ravichander|
Kangal Neeye|Sithara|2012|ta|film|Muppozhudhum Un Karpanaigal|G. V. Prakash Kumar|
Unakkenna Venum Sollu|Benny Dayal, Mahathi|2015|ta|film|Yennai Arindhaal|Harris Jayaraj|
Mersalaayitten|Anirudh Ravichander, Neeti Mohan|2015|ta|film|I|A. R. Rahman|
Naan Un|Arijit Singh, Chinmayi|2016|ta|film|24|A. R. Rahman|
Mazhai Kuruvi|A. R. Rahman|2018|ta|film|Chekka Chivantha Vaanam|A. R. Rahman|
# Hindi
Tujhe Dekha To|Kumar Sanu, Lata Mangeshkar|1995|hi|film|Dilwale Dulhania Le Jayenge|Jatin–Lalit|
Mere Khwabon Mein|Lata Mangeshkar|1995|hi|film|Dilwale Dulhania Le Jayenge|Jatin–Lalit|
Chaiyya Chaiyya|Sukhwinder Singh, Sapna Awasthi|1998|hi|film|Dil Se..|A. R. Rahman|
Dil Se Re|A. R. Rahman|1998|hi|film|Dil Se..|A. R. Rahman|
Kal Ho Naa Ho|Sonu Nigam|2003|hi|film|Kal Ho Naa Ho|Shankar–Ehsaan–Loy|
Tum Hi Ho|Arijit Singh|2013|hi|film|Aashiqui 2|Mithoon|
Channa Mereya|Arijit Singh|2016|hi|film|Ae Dil Hai Mushkil|Pritam|
Ae Dil Hai Mushkil|Arijit Singh|2016|hi|film|Ae Dil Hai Mushkil|Pritam|
Kesariya|Arijit Singh|2022|hi|film|Brahmāstra: Part One – Shiva|Pritam|
Raabta|Arijit Singh|2012|hi|film|Agent Vinod|Pritam|
Agar Tum Saath Ho|Alka Yagnik, Arijit Singh|2015|hi|film|Tamasha|A. R. Rahman|
Kun Faya Kun|A. R. Rahman, Javed Ali, Mohit Chauhan|2011|hi|film ghazal|Rockstar|A. R. Rahman|
Nadaan Parinde|A. R. Rahman, Mohit Chauhan|2011|hi|film rock|Rockstar|A. R. Rahman|
Tum Se Hi|Mohit Chauhan|2007|hi|film|Jab We Met|Pritam|
Kabira|Tochi Raina, Rekha Bhardwaj|2013|hi|film|Yeh Jawaani Hai Deewani|Pritam|
Badtameez Dil|Benny Dayal, Shefali Alvares|2013|hi|film|Yeh Jawaani Hai Deewani|Pritam|
Jai Ho|Sukhwinder Singh, Tanvi Shah, Mahalaxmi Iyer|2008|hi|film|Slumdog Millionaire|A. R. Rahman|
Masakali|Mohit Chauhan|2009|hi|film|Delhi-6|A. R. Rahman|
Rang De Basanti|Daler Mehndi, K. S. Chithra|2006|hi|film|Rang De Basanti|A. R. Rahman|
Luka Chuppi|Lata Mangeshkar, A. R. Rahman|2006|hi|film|Rang De Basanti|A. R. Rahman|
Tere Bina|A. R. Rahman, Chinmayi|2007|hi|film|Guru|A. R. Rahman|
Kehna Hi Kya|K. S. Chithra|1995|hi|film|Bombay|A. R. Rahman|
Taal Se Taal Mila|Alka Yagnik, Udit Narayan|1999|hi|film|Taal|A. R. Rahman|
Mitwa|Shafqat Amanat Ali, Shankar Mahadevan, Caralisa Monteiro|2006|hi|film|Kabhi Alvida Naa Kehna|Shankar–Ehsaan–Loy|
Kajra Re|Alisha Chinai, Shankar Mahadevan, Javed Ali|2005|hi|film|Bunty Aur Babli|Shankar–Ehsaan–Loy|
Dil Chahta Hai|Shankar Mahadevan|2001|hi|film|Dil Chahta Hai|Shankar–Ehsaan–Loy|
Senorita|Farhan Akhtar, Hrithik Roshan, Abhay Deol, María del Mar Fernández|2011|hi|film|Zindagi Na Milegi Dobara|Shankar–Ehsaan–Loy|
Maa|Shankar Mahadevan|2007|hi|film|Taare Zameen Par|Shankar–Ehsaan–Loy|
Breathless|Shankar Mahadevan|1998|hi|pop|Breathless|Shankar–Ehsaan–Loy|
Kuch Kuch Hota Hai|Udit Narayan, Alka Yagnik|1998|hi|film|Kuch Kuch Hota Hai|Jatin–Lalit|
Pehla Nasha|Udit Narayan, Sadhana Sargam|1992|hi|film|Jo Jeeta Wohi Sikandar|Jatin–Lalit|
Kabhi Kabhi Mere Dil Mein|Mukesh, Lata Mangeshkar|1976|hi|film|Kabhi Kabhie|Khayyam|
Lag Jaa Gale|Lata Mangeshkar|1964|hi|film|Woh Kaun Thi?|Madan Mohan|
Ajeeb Dastan Hai Yeh|Lata Mangeshkar|1960|hi|film|Dil Apna Aur Preet Parai|Shankar–Jaikishan|
Pyar Kiya To Darna Kya|Lata Mangeshkar|1960|hi|film|Mughal-e-Azam|Naushad|
Aaj Phir Jeene Ki Tamanna Hai|Lata Mangeshkar|1965|hi|film|Guide|S. D. Burman|
Gata Rahe Mera Dil|Kishore Kumar, Lata Mangeshkar|1965|hi|film|Guide|S. D. Burman|
Tere Bina Zindagi Se|Lata Mangeshkar, Kishore Kumar|1975|hi|film|Aandhi|R. D. Burman|
Mere Sapno Ki Rani|Kishore Kumar|1969|hi|film|Aradhana|S. D. Burman|
Roop Tera Mastana|Kishore Kumar|1969|hi|film|Aradhana|S. D. Burman|
Pal Pal Dil Ke Paas|Kishore Kumar|1973|hi|film|Blackmail|Kalyanji–Anandji|
Zindagi Ek Safar Hai Suhana|Kishore Kumar|1971|hi|film|Andaz|Shankar–Jaikishan|
Ek Ladki Ko Dekha|Kumar Sanu|1994|hi|film|1942: A Love Story|R. D. Burman|
Chura Liya Hai Tumne Jo Dil Ko|Asha Bhosle, Mohammed Rafi|1973|hi|film|Yaadon Ki Baaraat|R. D. Burman|
Dum Maro Dum|Asha Bhosle|1971|hi|film|Hare Rama Hare Krishna|R. D. Burman|
Piya Tu Ab To Aaja|Asha Bhosle|1971|hi|film|Caravan|R. D. Burman|
Yeh Dosti|Kishore Kumar, Manna Dey|1975|hi|film|Sholay|R. D. Burman|
Mehbooba Mehbooba|R. D. Burman|1975|hi|film|Sholay|R. D. Burman|
Kya Hua Tera Wada|Mohammed Rafi|1977|hi|film|Hum Kisise Kum Naheen|R. D. Burman|
Chaudhvin Ka Chand|Mohammed Rafi|1960|hi|film|Chaudhvin Ka Chand|Ravi|
Baharon Phool Barsao|Mohammed Rafi|1966|hi|film|Suraj|Shankar–Jaikishan|
Likhe Jo Khat Tujhe|Mohammed Rafi|1968|hi|film|Kanyadaan|Shankar–Jaikishan|
Mera Joota Hai Japani|Mukesh|1955|hi|film|Shree 420|Shankar–Jaikishan|
Awara Hoon|Mukesh|1951|hi|film|Awaara|Shankar–Jaikishan|
Kabhi Alvida Naa Kehna|Sonu Nigam, Alka Yagnik|2006|hi|film|Kabhi Alvida Naa Kehna|Shankar–Ehsaan–Loy|
Suraj Hua Maddham|Sonu Nigam, Alka Yagnik|2001|hi|film|Kabhi Khushi Kabhie Gham...|Sandesh Shandilya|
Kabhi Khushi Kabhie Gham|Lata Mangeshkar|2001|hi|film|Kabhi Khushi Kabhie Gham...|Jatin–Lalit|
Main Agar Kahoon|Sonu Nigam, Shreya Ghoshal|2007|hi|film|Om Shanti Om|Vishal–Shekhar|
Dard-e-Disco|Sukhwinder Singh|2007|hi|film|Om Shanti Om|Vishal–Shekhar|
Tujh Mein Rab Dikhta Hai|Roop Kumar Rathod|2008|hi|film|Rab Ne Bana Di Jodi|Salim–Sulaiman|
Chak De! India|Sukhwinder Singh|2007|hi|film|Chak De! India|Salim–Sulaiman|
All Izz Well|Sonu Nigam, Shaan, Swanand Kirkire|2009|hi|film|3 Idiots|Shantanu Moitra|
Zoobi Doobi|Sonu Nigam, Shreya Ghoshal|2009|hi|film|3 Idiots|Shantanu Moitra|
Give Me Some Sunshine|Suraj Jagan, Sharman Joshi|2009|hi|film|3 Idiots|Shantanu Moitra|
Munni Badnaam Hui|Mamta Sharma, Aishwarya Nigam|2010|hi|film|Dabangg|Lalit Pandit|
Sheila Ki Jawani|Sunidhi Chauhan, Vishal Dadlani|2010|hi|film|Tees Maar Khan|Vishal–Shekhar|
Chammak Challo|Akon, Hamsika Iyer|2011|hi|film|Ra.One|Vishal–Shekhar|
Gerua|Arijit Singh, Antara Mitra|2015|hi|film|Dilwale|Pritam|
Gulabi Aankhen|Mohammed Rafi|1970|hi|film|The Train|R. D. Burman|
Dil Diyan Gallan|Atif Aslam|2017|hi|film|Tiger Zinda Hai|Vishal–Shekhar|
Tera Hone Laga Hoon|Atif Aslam, Alisha Chinai|2009|hi|film|Ajab Prem Ki Ghazab Kahani|Pritam|
Pehli Nazar Mein|Atif Aslam|2008|hi|film|Race|Pritam|
Tu Jaane Na|Atif Aslam|2009|hi|film|Ajab Prem Ki Ghazab Kahani|Pritam|
Aadat|Atif Aslam|2005|hi|film|Kalyug|Mithoon|
Tadap Tadap Ke|K. K.|1999|hi|film|Hum Dil De Chuke Sanam|Ismail Darbar|
Aankhon Ki Gustakhiyan|Kavita Krishnamurthy, Kumar Sanu|1999|hi|film|Hum Dil De Chuke Sanam|Ismail Darbar|
Dola Re Dola|Shreya Ghoshal, Kavita Krishnamurthy, K. K.|2002|hi|film|Devdas|Ismail Darbar|
Deewani Mastani|Shreya Ghoshal|2015|hi|film|Bajirao Mastani|Sanjay Leela Bhansali|
Ghoomar|Shreya Ghoshal, Swaroop Khan|2018|hi|film|Padmaavat|Sanjay Leela Bhansali|
Teri Meri|Rahat Fateh Ali Khan, Shreya Ghoshal|2011|hi|film|Bodyguard|Himesh Reshammiya|
Tum Jo Aaye|Rahat Fateh Ali Khan, Tulsi Kumar|2010|hi|film|Once Upon a Time in Mumbaai|Pritam|
Jag Ghoomeya|Rahat Fateh Ali Khan|2016|hi|film|Sultan|Vishal–Shekhar|
Tere Naina|Shankar Mahadevan, Shreya Ghoshal|2010|hi|film|My Name Is Khan|Shankar–Ehsaan–Loy|
Sajda|Rahat Fateh Ali Khan, Shankar Mahadevan, Richa Sharma|2010|hi|film ghazal|My Name Is Khan|Shankar–Ehsaan–Loy|
Tum Mile|Neeraj Shridhar|2009|hi|film|Tum Mile|Pritam|
Ilahi|Arijit Singh|2013|hi|film|Yeh Jawaani Hai Deewani|Pritam|
Apna Time Aayega|Ranveer Singh, Divine|2019|hi|film hiphop|Gully Boy|Dub Sharma|
Mere Gully Mein|Divine, Naezy|2015|hi|hiphop||Sez on the Beat|
Kar Har Maidaan Fateh|Sukhwinder Singh, Shreya Ghoshal|2018|hi|film|Sanju|Vikram Montrose|
Bekhayali|Sachet Tandon|2019|hi|film|Kabir Singh|Sachet–Parampara|
Tera Ban Jaunga|Akhil Sachdeva, Tulsi Kumar|2019|hi|film|Kabir Singh|Akhil Sachdeva|
Raataan Lambiyan|Jubin Nautiyal, Asees Kaur|2021|hi|film|Shershaah|Tanishk Bagchi|
Chaleya|Arijit Singh, Shilpa Rao|2023|hi|film|Jawan|Anirudh Ravichander|
Zinda Banda|Anirudh Ravichander|2023|hi|film|Jawan|Anirudh Ravichander|
Jhoome Jo Pathaan|Arijit Singh, Sukriti Kakar|2023|hi|film|Pathaan|Vishal–Shekhar|
Satranga|Arijit Singh|2023|hi|film|Animal|Shreyas Puranik|
Ae Watan|Arijit Singh, Sunidhi Chauhan|2018|hi|film|Raazi|Shankar–Ehsaan–Loy|
Tujhse Naraz Nahi Zindagi|Lata Mangeshkar|1983|hi|film|Masoom|R. D. Burman|
Ek Pyar Ka Nagma Hai|Lata Mangeshkar, Mukesh|1972|hi|film|Shor|Laxmikant–Pyarelal|
Mere Rang Mein Rangne Wali|S. P. Balasubrahmanyam|1989|hi|film|Maine Pyar Kiya|Raamlaxman|
# Malayalam
Jimikki Kammal|Vineeth Sreenivasan, Ranjith Unni|2017|ml|film|Velipadinte Pusthakam|Shaan Rahman|
Malare|Vijay Yesudas|2015|ml|film|Premam|Rajesh Murugesan|
Aluva Puzhayude|Vineeth Sreenivasan|2015|ml|film|Premam|Rajesh Murugesan|
Kalippu|Murali Gopy|2015|ml|film|Premam|Rajesh Murugesan|
Anuraagathin Velayil|Vineeth Sreenivasan|2012|ml|film|Thattathin Marayathu|Shaan Rahman|
Muthuchippi Poloru|Sachin Warrier, Remya Nambeesan|2012|ml|film|Thattathin Marayathu|Shaan Rahman|
Thumbi Vaa|S. Janaki|1982|ml|film|Olangal|Ilaiyaraaja|
Harivarasanam|K. J. Yesudas|1975|ml|film devo|Swamy Ayyappan|G. Devarajan|
Pramadavanam|K. J. Yesudas|1990|ml|film classical|His Highness Abdullah|Raveendran|
Pavizha Mazha|K. S. Harisankar|2019|ml|film|Athiran|P. S. Jayhari|
Jeevamshamayi|K. S. Harisankar, Shreya Ghoshal|2018|ml|film|Theevandi|Kailas Menon|
Kudukku|Vineeth Sreenivasan, Neha Nair|2019|ml|film|Love Action Drama|Shaan Rahman|
Uyiril Thodum|Sooraj Santhosh, Anne Amie|2019|ml|film|Kumbalangi Nights|Sushin Shyam|
Cherathukal|Sithara Krishnakumar|2019|ml|film|Kumbalangi Nights|Sushin Shyam|
Illuminati|Dabzee|2024|ml|film hiphop|Aavesham|Sushin Shyam|
Kuthanthram|Vedan|2024|ml|film hiphop|Manjummel Boys|Sushin Shyam|
Ente Khalbile|Vineeth Sreenivasan|2006|ml|film|Classmates|Alex Paul|
Kaathirunnu|Shreya Ghoshal|2015|ml|film|Ennu Ninte Moideen|M. Jayachandran|
Sharadambaram|K. S. Chithra|2015|ml|film|Ennu Ninte Moideen|M. Jayachandran|
Manikya Malaraya Poovi|Vineeth Sreenivasan|2018|ml|film|Oru Adaar Love|Shaan Rahman|
Mizhiyil Ninnum|Shahabaz Aman|2017|ml|film|Mayaanadhi|Rex Vijayan|
Pinneyum Pinneyum|K. J. Yesudas|2000|ml|film|Krishnagudiyil Oru Pranayakalathu|Vidyasagar|
Ethrayo Janmamay|Srinivas, Sujatha|1998|ml|film|Summer in Bethlehem|Vidyasagar|
Anuraga Vilochananayi|Shreya Ghoshal, V. Sreekumar|2009|ml|film|Neelathamara|Vidyasagar|
Oru Murai Vanthu Parthaya|K. S. Chithra|1993|ml|film|Manichitrathazhu|M. G. Radhakrishnan|
Pazhamthamizh Pattizhayum|K. J. Yesudas|1993|ml|film|Manichitrathazhu|M. G. Radhakrishnan|
Kayamboo Kannil Vidarum|K. J. Yesudas|1969|ml|film|Nadhi|G. Devarajan|
Manjalayil Mungi Thorthi|P. Jayachandran|1966|ml|film|Kalithozhan|G. Devarajan|
Kadalinakkare Ponore|K. J. Yesudas|1965|ml|film|Chemmeen|Salil Chowdhury|
Manasa Maine Varu|Manna Dey|1965|ml|film|Chemmeen|Salil Chowdhury|
Pennale Pennale|K. J. Yesudas, P. Leela|1965|ml|film|Chemmeen|Salil Chowdhury|
Thamasamenthe Varuvan|K. J. Yesudas|1964|ml|film|Bhargavi Nilayam|M. S. Baburaj|
Hridayathin Madhupathram|K. J. Yesudas|1968|ml|film|Karthika|M. S. Baburaj|
Pranasakhi Njan|K. P. Udayabhanu|1967|ml|film|Pareeksha|M. S. Baburaj|
Arikil Nee Undayirunnenkil|K. J. Yesudas|1987|ml|film|Nee Ethra Dhanya|G. Devarajan|
Aayiram Kannumai|K. J. Yesudas|1984|ml|film|Nokkethadhoorathu Kannum Nattu|Jerry Amaldev|
Melle Melle Mukhapadam|K. J. Yesudas|1987|ml|film|Oru Minnaminunginte Nurunguvettam|Johnson|
Kanneer Poovinte|K. J. Yesudas|1989|ml|film|Kireedam|Johnson|
Rajahamsame|K. S. Chithra|1993|ml|film|Chamayam|Johnson|
Paadam Pootha Kaalam|M. G. Sreekumar|1988|ml|film|Chithram|Kannur Rajan|
Nilaavinte Neelabhasma|M. G. Sreekumar|1995|ml|film|Agnidevan|M. G. Radhakrishnan|
Kaarmukil Varnante Chundil|K. S. Chithra|2002|ml|film|Nandanam|Raveendran|
Vaathilil Aa Vaathilil|Haricharan|2012|ml|film|Ustad Hotel|Gopi Sundar|
Chundari Penne|Dulquer Salmaan|2015|ml|film|Charlie|Gopi Sundar|
Mazhaneer Thullikal|Unni Menon|2011|ml|film|Beautiful|Ratheesh Vegha|
Nee Himamazhayayi|K. S. Harisankar, Nithya Mammen|2019|ml|film|Edakkad Battalion 06|Kailas Menon|
Darshana|Hesham Abdul Wahab, Darshana Rajendran|2021|ml|film|Hridayam|Hesham Abdul Wahab|
Onakka Munthiri|Divya Vineeth|2022|ml|film|Hridayam|Hesham Abdul Wahab|
Mazha Kondu Mathram|Vijay Yesudas|2012|ml|film|Spirit|Shahabaz Aman|
Anuragini Ithaa|K. J. Yesudas|1986|ml|film|Oru Kudakeezhil|Johnson|
# Telugu
Naatu Naatu|Rahul Sipligunj, Kaala Bhairava|2022|te|film|RRR|M. M. Keeravani|
Dosti|Hemachandra|2022|te|film|RRR|M. M. Keeravani|
Komuram Bheemudo|Kaala Bhairava|2022|te|film|RRR|M. M. Keeravani|
Saahore Baahubali|Daler Mehndi, M. M. Keeravani|2017|te|film|Baahubali 2: The Conclusion|M. M. Keeravani|
Dheevara|Ramya Behara, Deepu|2015|te|film|Baahubali: The Beginning|M. M. Keeravani|
Manohari|Mohana Bhogaraju, Revanth|2015|te|film|Baahubali: The Beginning|M. M. Keeravani|
Saami Saami|Mounika Yadav|2021|te|film|Pushpa: The Rise|Devi Sri Prasad|
Srivalli|Sid Sriram|2021|te|film|Pushpa: The Rise|Devi Sri Prasad|
Oo Antava|Indravathi Chauhan|2021|te|film|Pushpa: The Rise|Devi Sri Prasad|
Pushpa Pushpa|Nakash Aziz, Deepak Blue|2024|te|film|Pushpa 2: The Rule|Devi Sri Prasad|
Sooseki|Shreya Ghoshal|2024|te|film|Pushpa 2: The Rule|Devi Sri Prasad|
Butta Bomma|Armaan Malik|2020|te|film|Ala Vaikunthapurramuloo|Thaman S|
Samajavaragamana|Sid Sriram|2019|te|film|Ala Vaikunthapurramuloo|Thaman S|
Ramuloo Ramulaa|Anurag Kulkarni, Mangli|2019|te|film|Ala Vaikunthapurramuloo|Thaman S|
Inkem Inkem Inkem Kaavaale|Sid Sriram|2018|te|film|Geetha Govindam|Gopi Sundar|
Vachindamma|Sid Sriram|2018|te|film|Geetha Govindam|Gopi Sundar|
Kalaavathi|Sid Sriram|2022|te|film|Sarkaru Vaari Paata|Thaman S|
Kurchi Madathapetti|Sahithi Chaganti, Sri Krishna|2024|te|film|Guntur Kaaram|Thaman S|
Dum Masala|Sanjith Hegde|2024|te|film|Guntur Kaaram|Thaman S|
Neeli Neeli Aakasam|Sid Sriram, Sunitha|2020|te|film|30 Rojullo Preminchadam Ela|Anup Rubens|
Undiporaadhey|Sid Sriram|2018|te|film|Hushaaru|Radhan|
Saranga Dariya|Mangli|2021|te|film folk|Love Story|Pawan Ch|
Nee Kannu Neeli Samudram|Javed Ali|2021|te|film|Uppena|Devi Sri Prasad|
Aa Ante Amalapuram|Malathy|2004|te|film|Aarya|Devi Sri Prasad|
Vintunnava|Karthik, Shreya Ghoshal|2010|te|film|Ye Maaya Chesave|A. R. Rahman|
Kundanapu Bomma|Benny Dayal, Kalyani Menon|2010|te|film|Ye Maaya Chesave|A. R. Rahman|
Inthandham|S. P. Charan|2022|te|film|Sita Ramam|Vishal Chandrashekhar|
Oh Sita Hey Rama|S. P. Charan, Ramya Behara|2022|te|film|Sita Ramam|Vishal Chandrashekhar|
Kaanunna Kalyanam|Anurag Kulkarni, Sinduri|2022|te|film|Sita Ramam|Vishal Chandrashekhar|
Maate Vinadhuga|Sid Sriram|2018|te|film|Taxiwaala|Jakes Bejoy|
Vachinde|Madhu Priya, Ramky|2017|te|film folk|Fidaa|Shakthikanth Karthick|
Rangamma Mangamma|M. M. Manasi|2018|te|film folk|Rangasthalam|Devi Sri Prasad|
Jigelu Rani|Rela Kumar, Ganta Venkata Lakshmi|2018|te|film|Rangasthalam|Devi Sri Prasad|
Entha Sakkagunnave|Devi Sri Prasad|2018|te|film|Rangasthalam|Devi Sri Prasad|
Seeti Maar|Jaspreet Jasz, Rita|2017|te|film|Duvvada Jagannadham|Devi Sri Prasad|
Mind Block|Blaaze, Ranina Reddy|2020|te|film|Sarileru Neekevvaru|Devi Sri Prasad|
Chuttamalle|Shilpa Rao|2024|te|film|Devara: Part 1|Anirudh Ravichander|
Daavudi|Nakash Aziz, Ramya Behara|2024|te|film|Devara: Part 1|Anirudh Ravichander|
Hoyna Hoyna|Inno Genga|2019|te|film|Nani's Gang Leader|Anirudh Ravichander|
Adhento Gaani Vunnapaatuga|Anirudh Ravichander|2019|te|film|Jersey|Anirudh Ravichander|
Priyathama Priyathama|Chinmayi|2019|te|film|Majili|Gopi Sundar|
Chitti|Ram Miriyala|2021|te|film|Jathi Ratnalu|Radhan|
Nijame Ne Chebutunna|Sid Sriram|2023|te|film|Ooru Peru Bhairavakona|Shekar Chandra|
Samayama|Anurag Kulkarni, Sithara Krishnakumar|2023|te|film|Hi Nanna|Hesham Abdul Wahab|
Mounamelanoyi|S. P. Balasubrahmanyam, S. Janaki|1983|te|film|Saagara Sangamam|Ilaiyaraaja|
Vedam Anuvanuvuna|S. P. Balasubrahmanyam|1983|te|film classical|Saagara Sangamam|Ilaiyaraaja|
Shankara Nadasarirapara|S. P. Balasubrahmanyam|1980|te|film classical|Sankarabharanam|K. V. Mahadevan|
Omkara Nadanusandhanam|S. P. Balasubrahmanyam, S. Janaki|1980|te|film classical|Sankarabharanam|K. V. Mahadevan|
Maate Mantramu|S. P. Balasubrahmanyam, S. P. Sailaja|1981|te|film|Seethakoka Chilaka|Ilaiyaraaja|
Abbanee Teeyani Debba|S. P. Balasubrahmanyam, K. S. Chithra|1990|te|film|Jagadeka Veerudu Athiloka Sundari|Ilaiyaraaja|
# Spanish
La Bamba|Ritchie Valens|1958|es|latin rock|||
Oye Como Va|Santana|1970|es|latin rock|Abraxas||
Gracias a la Vida|Violeta Parra|1966|es|folk latin|||
Sabor a Mí|Eydie Gormé and Trío Los Panchos|1964|es|latin|||
Vivir Así Es Morir de Amor|Camilo Sesto|1978|es|pop latin|||
Como la Flor|Selena|1987|es|latin|||
Bidi Bidi Bom Bom|Selena|1994|es|latin pop|Amor Prohibido||
Persiana Americana|Soda Stereo|1986|es|rock|Signos||
De Música Ligera|Soda Stereo|1990|es|rock|Canción Animal||
Rayando el Sol|Maná|1990|es|rock latin|Falta Amor||
Clavado en un Bar|Maná|1997|es|rock latin|Sueños Líquidos||
Corazón Espinado|Santana feat. Maná|1999|es|latin rock|Supernatural||
La Flaca|Jarabe de Palo|1996|es|rock latin|La Flaca||
Corazón Partío|Alejandro Sanz|1997|es|pop latin|Más||
Chan Chan|Buena Vista Social Club|1997|es|latin folk|Buena Vista Social Club||
La Vida Es un Carnaval|Celia Cruz|1998|es|latin|Mi Vida Es Cantar||
Estoy Aquí|Shakira|1995|es|pop latin|Pies Descalzos||
Ojos Así|Shakira|1998|es|pop latin|Dónde Están los Ladrones?||
Suerte|Shakira|2001|es|pop latin|Servicio de Lavandería||
La Tortura|Shakira feat. Alejandro Sanz|2005|es|pop latin|Fijación Oral, Vol. 1||
A Dios le Pido|Juanes|2002|es|pop latin|Un Día Normal||
La Camisa Negra|Juanes|2005|es|pop latin|Mi Sangre||
Me Enamora|Juanes|2007|es|pop latin|La Vida... Es Un Ratico||
Color Esperanza|Diego Torres|2001|es|pop latin|Un Mundo Diferente||
Rosas|La Oreja de Van Gogh|2003|es|pop|Lo Que te Conté Mientras te Hacías la Dormida||
Obsesión|Aventura|2002|es|latin|We Broke the Rules||
Gasolina|Daddy Yankee|2004|es|latin hiphop|Barrio Fino||
Valió la Pena|Marc Anthony|2004|es|latin|Valió la Pena||
Danza Kuduro|Don Omar feat. Lucenzo|2010|es|latin elec|Meet the Orphans||
Propuesta Indecente|Romeo Santos|2013|es|latin|Fórmula, Vol. 2||
Vivir Mi Vida|Marc Anthony|2013|es|latin|3.0||
Bailando|Enrique Iglesias feat. Descemer Bueno and Gente de Zona|2014|es|latin pop|Sex and Love||
Chantaje|Shakira feat. Maluma|2016|es|latin pop|El Dorado||
Felices los 4|Maluma|2017|es|latin pop|F.A.M.E.||
Mi Gente|J Balvin and Willy William|2017|es|latin elec|Vibras||
Dura|Daddy Yankee|2018|es|latin|||
Malamente|Rosalía|2018|es|latin pop|El Mal Querer||
Con Calma|Daddy Yankee feat. Snow|2019|es|latin|||
Tusa|Karol G and Nicki Minaj|2019|es|latin pop|KG0516||
Dákiti|Bad Bunny and Jhay Cortez|2020|es|latin elec|El Último Tour del Mundo||
Hawái|Maluma|2020|es|latin pop|Papi Juancho||
Bichota|Karol G|2020|es|latin|KG0516||
Me Porto Bonito|Bad Bunny and Chencho Corleone|2022|es|latin|Un Verano Sin Ti||
Tití Me Preguntó|Bad Bunny|2022|es|latin|Un Verano Sin Ti||
Provenza|Karol G|2022|es|latin pop|Mañana Será Bonito||
Despechá|Rosalía|2022|es|latin pop|Motomami||
La Bachata|Manuel Turizo|2022|es|latin|2000||
Quevedo: Bzrp Music Sessions, Vol. 52|Bizarrap and Quevedo|2022|es|elec latin|||
Shakira: Bzrp Music Sessions, Vol. 53|Bizarrap and Shakira|2023|es|elec latin|||
Ella Baila Sola|Eslabon Armado and Peso Pluma|2023|es|latin folk|Desvelado||
# Korean
Tell Me|Wonder Girls|2007|ko|pop|The Wonder Years||
Haru Haru|Big Bang|2008|ko|pop|Stand Up||
Gee|Girls' Generation|2009|ko|pop|Gee||
Sorry, Sorry|Super Junior|2009|ko|pop elec|Sorry, Sorry||
Ring Ding Dong|Shinee|2009|ko|pop|2009, Year of Us||
Good Day|IU|2010|ko|pop|Real||
I Am the Best|2NE1|2011|ko|pop elec|2NE1||
Fantastic Baby|Big Bang|2012|ko|pop elec|Alive||
Cherry Blossom Ending|Busker Busker|2012|ko|indie folk|Busker Busker 1st Album||
Gentleman|Psy|2013|ko|pop elec|||
Growl|Exo|2013|ko|pop|XOXO||
Bang Bang Bang|Big Bang|2015|ko|pop hiphop|Made||
Boombayah|Blackpink|2016|ko|pop hiphop|Square One||
Cheer Up|Twice|2016|ko|pop|Page Two||
TT|Twice|2016|ko|pop|Twicecoaster: Lane 1||
Very Nice|Seventeen|2016|ko|pop|Love & Letter Repackage||
Blood Sweat & Tears|BTS|2016|ko|pop elec|Wings||
Spring Day|BTS|2017|ko|pop|You Never Walk Alone||
DNA|BTS|2017|ko|pop elec|Love Yourself: Her||
Red Flavor|Red Velvet|2017|ko|pop|The Red Summer||
Through the Night|IU|2017|ko|pop folk|Palette||
Ddu-Du Ddu-Du|Blackpink|2018|ko|pop hiphop|Square Up||
Fake Love|BTS|2018|ko|pop|Love Yourself: Tear||
Idol|BTS|2018|ko|pop elec|Love Yourself: Answer||
What Is Love?|Twice|2018|ko|pop|What Is Love?||
Love Shot|Exo|2018|ko|pop rnb|Love Shot||
Kill This Love|Blackpink|2019|ko|pop|Kill This Love||
Boy with Luv|BTS feat. Halsey|2019|ko|pop|Map of the Soul: Persona||
Fancy|Twice|2019|ko|pop|Fancy You||
Psycho|Red Velvet|2019|ko|pop rnb|The ReVe Festival: Finale||
Blueming|IU|2019|ko|pop rock|Love Poem||
How Can I Love the Heartbreak, You're the One I Love|AKMU|2019|ko|pop folk|Sailing||
How You Like That|Blackpink|2020|ko|pop hiphop|The Album||
Lovesick Girls|Blackpink|2020|ko|pop|The Album||
Eight|IU feat. Suga|2020|ko|pop rock|||
God's Menu|Stray Kids|2020|ko|pop hiphop|Go Live||
Next Level|Aespa|2021|ko|pop elec|||
Tomboy|(G)I-dle|2022|ko|pop rock|I Never Die||
Love Dive|Ive|2022|ko|pop|Love Dive||
Antifragile|Le Sserafim|2022|ko|pop elec|Antifragile||
Hype Boy|NewJeans|2022|ko|pop|New Jeans||
Ditto|NewJeans|2022|ko|pop|OMG||
Pink Venom|Blackpink|2022|ko|pop hiphop|Born Pink||
Maniac|Stray Kids|2022|ko|pop hiphop|Oddinary||
OMG|NewJeans|2023|ko|pop rnb|OMG||OMG (NewJeans song)
I Am|Ive|2023|ko|pop|I've Ive||
Queencard|(G)I-dle|2023|ko|pop|I Feel||
Super|Seventeen|2023|ko|pop|FML||
Like Crazy|Jimin|2023|ko|pop elec|Face||
Supernova|Aespa|2024|ko|pop elec|Armageddon||
# Independent (not from films), across languages
O Sanam|Lucky Ali|1996|hi|indie pop|Sunoh||
Dooba Dooba|Silk Route|1998|hi|indie rock|Boondein||
Maaeri|Euphoria|2000|hi|indie rock|Phir Dhoom||
Kandisa|Indian Ocean|2000|hi|indie rock folk|Kandisa||
Tunak Tunak Tun|Daler Mehndi|1998|pa|indie pop|Tunak Tunak Tun||
Dil Dil Pakistan|Vital Signs|1987|ur|indie pop|Vital Signs 1||
Sayonee|Junoon|1997|ur|indie rock ghazal|Azadi||
Tajdar-e-Haram|Atif Aslam|2015|ur|indie devo ghazal|Coke Studio Season 8||
Afreen Afreen|Rahat Fateh Ali Khan, Momina Mustehsan|2016|ur|indie ghazal|Coke Studio Season 9||
Kana Yaari|Kaifi Khalil, Eva B, Abdul Wahab Bugti|2021|ur|indie folk|Coke Studio Season 14||
Pasoori|Ali Sethi, Shae Gill|2022|pa|indie pop|Coke Studio Season 14||
Tu Jhoom|Naseebo Lal, Abida Parveen|2022|ur|indie ghazal|Coke Studio Season 14||
Choo Lo|The Local Train|2015|hi|indie rock|Aalas Ka Pedh||
Aaoge Tum Kabhi|The Local Train|2015|hi|indie rock|Aalas Ka Pedh||
Kasoor|Prateek Kuhad|2018|hi|indie folk|cold/mess||
cold/mess|Prateek Kuhad|2018|en|indie folk|cold/mess||
Baarishein|Anuv Jain|2019|hi|indie folk|||
Husn|Anuv Jain|2023|hi|indie folk|||
Udd Gaye|Ritviz|2017|hi|indie elec|||
Liggi|Ritviz|2018|hi|indie elec|||
Mysore Se Aayi|Raghu Dixit|2008|hi|indie folk|Raghu Dixit||
Laung Gawacha|Nucleya feat. Avneet Khurmi|2016|pa|indie elec|Raja Baja||
Brown Munde|AP Dhillon, Gurinder Gill, Shinda Kahlon|2020|pa|indie hiphop|||
Excuses|AP Dhillon, Gurinder Gill|2020|pa|indie pop|||
So High|Sidhu Moose Wala|2017|pa|indie hiphop|||
Lover|Diljit Dosanjh|2021|pa|indie pop|Moonchild Era||Lover (Diljit Dosanjh song)
Big Dawgs|Hanumankind feat. Kalmi|2024|en|indie hiphop|||
Fish Rock|Thaikkudam Bridge|2013|ml|indie rock folk|||
Navarasam|Thaikkudam Bridge|2015|ml|indie rock|Navarasam||
Nada Nada|Avial|2008|ml|indie rock|Avial||
Sundariye Vaa|Franco|2004|ml|indie pop|Chembakame||
Where Is My Mind?|Pixies|1988|en|indie rock|Surfer Rosa||
Teen Age Riot|Sonic Youth|1988|en|indie rock|Daydream Nation||
Cut Your Hair|Pavement|1994|en|indie rock|Crooked Rain, Crooked Rain||
In the Aeroplane Over the Sea|Neutral Milk Hotel|1998|en|indie folk|In the Aeroplane Over the Sea||
New Slang|The Shins|2001|en|indie rock|Oh, Inverted World||
Last Nite|The Strokes|2001|en|indie rock|Is This It||
Reptilia|The Strokes|2004|en|indie rock|Room on Fire||
Obstacle 1|Interpol|2002|en|indie rock|Turn On the Bright Lights||
Maps|Yeah Yeah Yeahs|2003|en|indie rock|Fever to Tell||
Such Great Heights|The Postal Service|2003|en|indie elec|Give Up||
Heartbeats|José González|2003|en|indie folk|Veneer||
Take Me Out|Franz Ferdinand|2004|en|indie rock|Franz Ferdinand||
Float On|Modest Mouse|2004|en|indie rock|Good News for People Who Love Bad News||
Wake Up|Arcade Fire|2004|en|indie rock|Funeral||Wake Up (Arcade Fire song)
I'd Rather Dance with You|Kings of Convenience|2004|en|indie folk|Riot on an Empty Street||
I Bet You Look Good on the Dancefloor|Arctic Monkeys|2005|en|indie rock|Whatever People Say I Am, That's What I'm Not||
Chicago|Sufjan Stevens|2005|en|indie folk|Illinois||Chicago (Sufjan Stevens song)
I Will Follow You into the Dark|Death Cab for Cutie|2005|en|indie rock|Plans||
Young Folks|Peter Bjorn and John|2006|en|indie pop|Writer's Block||
Samson|Regina Spektor|2006|en|indie pop|Begin to Hope||
505|Arctic Monkeys|2007|en|indie rock|Favourite Worst Nightmare||
1234|Feist|2007|en|indie pop|The Reminder||
All My Friends|LCD Soundsystem|2007|en|indie elec|Sound of Silver||
Flightless Bird, American Mouth|Iron & Wine|2007|en|indie folk|The Shepherd's Dog||
Skinny Love|Bon Iver|2008|en|indie folk|For Emma, Forever Ago||
White Winter Hymnal|Fleet Foxes|2008|en|indie folk|Fleet Foxes||
A-Punk|Vampire Weekend|2008|en|indie rock|Vampire Weekend||
Electric Feel|MGMT|2008|en|indie elec|Oracular Spectacular||
Kids|MGMT|2008|en|indie elec|Oracular Spectacular||Kids (MGMT song)
Sleepyhead|Passion Pit|2008|en|indie elec|Chunk of Change||
Dog Days Are Over|Florence and the Machine|2008|en|indie pop|Lungs||
Two Weeks|Grizzly Bear|2009|en|indie rock|Veckatimest||
Home|Edward Sharpe and the Magnetic Zeros|2009|en|indie folk|Up from Below||Home (Edward Sharpe and the Magnetic Zeros song)
Crystalised|The xx|2009|en|indie|xx||
Feel It All Around|Washed Out|2009|en|indie elec|Life of Leisure||
Alors on danse|Stromae|2009|fr|elec indie|Cheese||
Bloodbuzz Ohio|The National|2010|en|indie rock|High Violet||
The Suburbs|Arcade Fire|2010|en|indie rock|The Suburbs||The Suburbs (song)
Bloom|The Paper Kites|2010|en|indie folk|Woodland||
Holocene|Bon Iver|2011|en|indie folk|Bon Iver, Bon Iver||
Midnight City|M83|2011|en|indie elec|Hurry Up, We're Dreaming||
What You Know|Two Door Cinema Club|2011|en|indie rock|Tourist History||
Shuffle|Bombay Bicycle Club|2011|en|indie rock|A Different Kind of Fix||
Little Talks|Of Monsters and Men|2011|en|indie folk|My Head Is an Animal||
Breezeblocks|Alt-J|2012|en|indie rock|An Awesome Wave||
Thinkin Bout You|Frank Ocean|2012|en|rnb indie|Channel Orange||
Sweater Weather|The Neighbourhood|2012|en|indie rock|I Love You.||
Chocolate|The 1975|2013|en|indie rock|The 1975||Chocolate (The 1975 song)
My Number|Foals|2013|en|indie rock|Holy Fire||
Avant Gardener|Courtney Barnett|2013|en|indie rock|The Double EP: A Sea of Split Peas||
Easy Easy|King Krule|2013|en|indie rock|6 Feet Beneath the Moon||
Freaks|Surf Curse|2013|en|indie rock|Buds||
Papaoutai|Stromae|2013|fr|elec indie|Racine carrée||
Chamber of Reflection|Mac DeMarco|2014|en|indie rock|Salad Days||
Archie, Marry Me|Alvvays|2014|en|indie pop|Alvvays||
Tilted|Christine and the Queens|2014|en|indie pop elec|Chaleur humaine||
Wi Ing Wi Ing|Hyukoh|2014|ko|indie rock|20||
The Less I Know the Better|Tame Impala|2015|en|indie rock|Currents||
Let It Happen|Tame Impala|2015|en|indie rock|Currents||
Space Song|Beach House|2015|en|indie|Depression Cherry||
Anchor|Novo Amor|2015|en|indie folk|Woodgate, NY||
Hasta la Raíz|Natalia Lafourcade|2015|es|indie pop latin|Hasta la Raíz||
Tu Falta de Querer|Mon Laferte|2015|es|indie latin|Mon Laferte, Vol. 1||
Somebody Else|The 1975|2016|en|indie pop|I Like It When You Sleep, for You Are So Beautiful yet So Unaware of It||
Pink + White|Frank Ocean|2016|en|rnb indie|Blonde||
Get You|Daniel Caesar feat. Kali Uchis|2016|en|rnb indie|Freudian||
Jungle|Tash Sultana|2016|en|indie rock|Notion||
Drunk Drivers/Killer Whales|Car Seat Headrest|2016|en|indie rock|Teens of Denial||
Best Part|Daniel Caesar feat. H.E.R.|2017|en|rnb indie|Freudian||
Motion Sickness|Phoebe Bridgers|2017|en|indie folk|Stranger in the Alps||
Pretty Girl|Clairo|2017|en|indie pop|diary 001||
Apocalypse|Cigarettes After Sex|2017|en|indie|Cigarettes After Sex||
Loving Is Easy|Rex Orange County|2017|en|indie pop|Apricot Princess||
Everytime|Boy Pablo|2017|en|indie pop|Roy Pablo||
Goodie Bag|Still Woozy|2017|en|indie pop|||
Coffee|Beabadoobee|2017|en|indie folk|Patched Up||
Mystery of Love|Sufjan Stevens|2017|en|indie folk|Call Me by Your Name||
Don't Delete the Kisses|Wolf Alice|2017|en|indie rock|Visions of a Life||
Lo Que Siento|Cuco|2017|es|indie pop|Wannabewithu||
Washing Machine Heart|Mitski|2018|en|indie rock|Be the Cowboy||
Pristine|Snail Mail|2018|en|indie rock|Lush||
we fell in love in october|girl in red|2018|en|indie pop|||
Can I Call You Tonight?|Dayglow|2018|en|indie pop|Fuzzybrain||
Slow Dancing in the Dark|Joji|2018|en|rnb indie|Ballads 1||
Show Me How|Men I Trust|2018|en|indie pop|Oncle Jazz||
Maria También|Khruangbin|2018|instr|indie rock|Con Todo El Mundo||
Sofia|Clairo|2019|en|indie pop|Immunity||
Not|Big Thief|2019|en|indie rock|Two Hands||
Are You Bored Yet?|Wallows feat. Clairo|2019|en|indie rock|Nothing Happens||
Balance ton quoi|Angèle|2019|fr|indie pop|Brol||
For Lovers Who Hesitate|Jannabi|2019|ko|indie rock|Legend||
Yoru ni Kakeru|Yoasobi|2019|ja|pop elec indie|||
Kyoto|Phoebe Bridgers|2020|en|indie rock|Punisher||
Black Dog|Arlo Parks|2020|en|indie pop|||
Shinunoga E-Wa|Fujii Kaze|2020|ja|pop rnb indie|Help Ever Hurt Never||
Be Sweet|Japanese Breakfast|2021|en|indie pop|Jubilee||
Chaise Longue|Wet Leg|2021|en|indie rock|Wet Leg||
Bad Habit|Steve Lacy|2022|en|indie rnb|Gemini Rights||
Stick Season|Noah Kahan|2022|en|indie folk|Stick Season||
ceilings|Lizzy McAlpine|2022|en|indie folk|Five Seconds Flat||
Not Strong Enough|Boygenius|2023|en|indie rock|The Record||
Glue Song|Beabadoobee|2023|en|indie pop|This Is How Tomorrow Moves||
My Love Mine All Mine|Mitski|2023|en|indie folk|The Land Is Inhospitable and So Are We||
Starburster|Fontaines D.C.|2024|en|indie rock|Romance||
Hoppípolla|Sigur Rós|2005|is|indie rock|Takk...||
Labios Rotos|Zoé|2011|es|indie rock latin|MTV Unplugged/Música de Fondo||
Eres|Café Tacvba|2003|es|indie rock latin|Cuatro Caminos||
Jo Tum Mere Ho|Anuv Jain|2024|hi|indie folk|||
295|Sidhu Moose Wala|2022|pa|indie hiphop|||295 (song)
Kaantha|Masala Coffee|2014|ml|indie folk|||
Intro|The xx|2009|instr|indie|xx||Intro (The xx song)
Nights|Frank Ocean|2016|en|rnb indie|Blonde||Nights (Frank Ocean song)
Retrograde|James Blake|2013|en|indie elec|Overgrown||
Lua|Bright Eyes|2005|en|indie folk|I'm Wide Awake, It's Morning||
Naive|The Kooks|2006|en|indie rock|Inside In/Inside Out||
Fluorescent Adolescent|Arctic Monkeys|2007|en|indie rock|Favourite Worst Nightmare||
Hey There Delilah|Plain White T's|2006|en|indie pop|All That We Needed||
Kahani Suno 2.0|Kaifi Khalil|2024|ur|indie pop|||
Jhol|Maanu, Annural Khalid|2024|ur|indie pop|Coke Studio Season 15||
`;
