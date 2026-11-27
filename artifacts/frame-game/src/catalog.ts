// Verbatim user-supplied catalog. Do not correct, update, or recategorize entries.
export interface Film { id: string; title: string; year: number; studioId: string }
const source = [
  {
    "id": "disney",
    "name": "Walt Disney Animation",
    "color": "#7aa8ff",
    "films": [
      {
        "title": "Snow White and the Seven Dwarfs",
        "year": 1937
      },
      {
        "title": "Pinocchio",
        "year": 1940
      },
      {
        "title": "Fantasia",
        "year": 1940
      },
      {
        "title": "Dumbo",
        "year": 1941
      },
      {
        "title": "Bambi",
        "year": 1942
      },
      {
        "title": "Saludos Amigos",
        "year": 1942
      },
      {
        "title": "The Three Caballeros",
        "year": 1944
      },
      {
        "title": "Make Mine Music",
        "year": 1946
      },
      {
        "title": "Fun and Fancy Free",
        "year": 1947
      },
      {
        "title": "Melody Time",
        "year": 1948
      },
      {
        "title": "The Adventures of Ichabod and Mr. Toad",
        "year": 1949
      },
      {
        "title": "Cinderella",
        "year": 1950
      },
      {
        "title": "Alice in Wonderland",
        "year": 1951
      },
      {
        "title": "Peter Pan",
        "year": 1953
      },
      {
        "title": "Lady and the Tramp",
        "year": 1955
      },
      {
        "title": "Sleeping Beauty",
        "year": 1959
      },
      {
        "title": "One Hundred and One Dalmatians",
        "year": 1961
      },
      {
        "title": "The Sword in the Stone",
        "year": 1963
      },
      {
        "title": "The Jungle Book",
        "year": 1967
      },
      {
        "title": "The Aristocats",
        "year": 1970
      },
      {
        "title": "Robin Hood",
        "year": 1973
      },
      {
        "title": "The Many Adventures of Winnie the Pooh",
        "year": 1977
      },
      {
        "title": "The Rescuers",
        "year": 1977
      },
      {
        "title": "The Fox and the Hound",
        "year": 1981
      },
      {
        "title": "The Black Cauldron",
        "year": 1985
      },
      {
        "title": "The Great Mouse Detective",
        "year": 1986
      },
      {
        "title": "Oliver & Company",
        "year": 1988
      },
      {
        "title": "The Little Mermaid",
        "year": 1989
      },
      {
        "title": "The Rescuers Down Under",
        "year": 1990
      },
      {
        "title": "Beauty and the Beast",
        "year": 1991
      },
      {
        "title": "Aladdin",
        "year": 1992
      },
      {
        "title": "The Lion King",
        "year": 1994
      },
      {
        "title": "Pocahontas",
        "year": 1995
      },
      {
        "title": "The Hunchback of Notre Dame",
        "year": 1996
      },
      {
        "title": "Hercules",
        "year": 1997
      },
      {
        "title": "Mulan",
        "year": 1998
      },
      {
        "title": "Tarzan",
        "year": 1999
      },
      {
        "title": "Fantasia 2000",
        "year": 1999
      },
      {
        "title": "Dinosaur",
        "year": 2000
      },
      {
        "title": "The Emperor's New Groove",
        "year": 2000
      },
      {
        "title": "Atlantis: The Lost Empire",
        "year": 2001
      },
      {
        "title": "Lilo & Stitch",
        "year": 2002
      },
      {
        "title": "Treasure Planet",
        "year": 2002
      },
      {
        "title": "Brother Bear",
        "year": 2003
      },
      {
        "title": "Home on the Range",
        "year": 2004
      },
      {
        "title": "Chicken Little",
        "year": 2005
      },
      {
        "title": "Meet the Robinsons",
        "year": 2007
      },
      {
        "title": "Bolt",
        "year": 2008
      },
      {
        "title": "The Princess and the Frog",
        "year": 2009
      },
      {
        "title": "Tangled",
        "year": 2010
      },
      {
        "title": "Winnie the Pooh",
        "year": 2011
      },
      {
        "title": "Wreck-It Ralph",
        "year": 2012
      },
      {
        "title": "Frozen",
        "year": 2013
      },
      {
        "title": "Big Hero 6",
        "year": 2014
      },
      {
        "title": "Zootopia",
        "year": 2016
      },
      {
        "title": "Moana",
        "year": 2016
      },
      {
        "title": "Ralph Breaks the Internet",
        "year": 2018
      },
      {
        "title": "Frozen II",
        "year": 2019
      },
      {
        "title": "Raya and the Last Dragon",
        "year": 2021
      },
      {
        "title": "Encanto",
        "year": 2021
      },
      {
        "title": "Strange World",
        "year": 2022
      },
      {
        "title": "Wish",
        "year": 2023
      },
      {
        "title": "Moana 2",
        "year": 2024
      },
      {
        "title": "Zootopia 2",
        "year": 2025
      }
    ]
  },
  {
    "id": "pixar",
    "name": "Pixar",
    "color": "#ff8a5c",
    "films": [
      {
        "title": "Toy Story",
        "year": 1995
      },
      {
        "title": "A Bug's Life",
        "year": 1998
      },
      {
        "title": "Toy Story 2",
        "year": 1999
      },
      {
        "title": "Monsters, Inc.",
        "year": 2001
      },
      {
        "title": "Finding Nemo",
        "year": 2003
      },
      {
        "title": "The Incredibles",
        "year": 2004
      },
      {
        "title": "Cars",
        "year": 2006
      },
      {
        "title": "Ratatouille",
        "year": 2007
      },
      {
        "title": "WALL·E",
        "year": 2008
      },
      {
        "title": "Up",
        "year": 2009
      },
      {
        "title": "Toy Story 3",
        "year": 2010
      },
      {
        "title": "Cars 2",
        "year": 2011
      },
      {
        "title": "Brave",
        "year": 2012
      },
      {
        "title": "Monsters University",
        "year": 2013
      },
      {
        "title": "Inside Out",
        "year": 2015
      },
      {
        "title": "The Good Dinosaur",
        "year": 2015
      },
      {
        "title": "Finding Dory",
        "year": 2016
      },
      {
        "title": "Cars 3",
        "year": 2017
      },
      {
        "title": "Coco",
        "year": 2017
      },
      {
        "title": "Incredibles 2",
        "year": 2018
      },
      {
        "title": "Toy Story 4",
        "year": 2019
      },
      {
        "title": "Onward",
        "year": 2020
      },
      {
        "title": "Soul",
        "year": 2020
      },
      {
        "title": "Luca",
        "year": 2021
      },
      {
        "title": "Turning Red",
        "year": 2022
      },
      {
        "title": "Lightyear",
        "year": 2022
      },
      {
        "title": "Elemental",
        "year": 2023
      },
      {
        "title": "Inside Out 2",
        "year": 2024
      },
      {
        "title": "Elio",
        "year": 2025
      },
      {
        "title": "Hoppers",
        "year": 2026
      },
      {
        "title": "Toy Story 5",
        "year": 2026
      }
    ]
  },
  {
    "id": "dreamworks",
    "name": "DreamWorks Animation",
    "color": "#5fd0e8",
    "films": [
      {
        "title": "Antz",
        "year": 1998
      },
      {
        "title": "The Prince of Egypt",
        "year": 1998
      },
      {
        "title": "The Road to El Dorado",
        "year": 2000
      },
      {
        "title": "Chicken Run",
        "year": 2000
      },
      {
        "title": "Shrek",
        "year": 2001
      },
      {
        "title": "Spirit: Stallion of the Cimarron",
        "year": 2002
      },
      {
        "title": "Sinbad: Legend of the Seven Seas",
        "year": 2003
      },
      {
        "title": "Shrek 2",
        "year": 2004
      },
      {
        "title": "Shark Tale",
        "year": 2004
      },
      {
        "title": "Madagascar",
        "year": 2005
      },
      {
        "title": "Wallace & Gromit: The Curse of the Were-Rabbit",
        "year": 2005
      },
      {
        "title": "Over the Hedge",
        "year": 2006
      },
      {
        "title": "Flushed Away",
        "year": 2006
      },
      {
        "title": "Shrek the Third",
        "year": 2007
      },
      {
        "title": "Bee Movie",
        "year": 2007
      },
      {
        "title": "Kung Fu Panda",
        "year": 2008
      },
      {
        "title": "Madagascar: Escape 2 Africa",
        "year": 2008
      },
      {
        "title": "Monsters vs. Aliens",
        "year": 2009
      },
      {
        "title": "How to Train Your Dragon",
        "year": 2010
      },
      {
        "title": "Shrek Forever After",
        "year": 2010
      },
      {
        "title": "Megamind",
        "year": 2010
      },
      {
        "title": "Kung Fu Panda 2",
        "year": 2011
      },
      {
        "title": "Puss in Boots",
        "year": 2011
      },
      {
        "title": "Madagascar 3: Europe's Most Wanted",
        "year": 2012
      },
      {
        "title": "Rise of the Guardians",
        "year": 2012
      },
      {
        "title": "The Croods",
        "year": 2013
      },
      {
        "title": "Turbo",
        "year": 2013
      },
      {
        "title": "Mr. Peabody & Sherman",
        "year": 2014
      },
      {
        "title": "How to Train Your Dragon 2",
        "year": 2014
      },
      {
        "title": "Penguins of Madagascar",
        "year": 2014
      },
      {
        "title": "Home",
        "year": 2015
      },
      {
        "title": "Kung Fu Panda 3",
        "year": 2016
      },
      {
        "title": "Trolls",
        "year": 2016
      },
      {
        "title": "The Boss Baby",
        "year": 2017
      },
      {
        "title": "Captain Underpants: The First Epic Movie",
        "year": 2017
      },
      {
        "title": "How to Train Your Dragon: The Hidden World",
        "year": 2019
      },
      {
        "title": "Abominable",
        "year": 2019
      },
      {
        "title": "Trolls World Tour",
        "year": 2020
      },
      {
        "title": "The Croods: A New Age",
        "year": 2020
      },
      {
        "title": "Spirit Untamed",
        "year": 2021
      },
      {
        "title": "The Boss Baby: Family Business",
        "year": 2021
      },
      {
        "title": "The Bad Guys",
        "year": 2022
      },
      {
        "title": "Puss in Boots: The Last Wish",
        "year": 2022
      },
      {
        "title": "Ruby Gillman, Teenage Kraken",
        "year": 2023
      },
      {
        "title": "Trolls Band Together",
        "year": 2023
      },
      {
        "title": "Kung Fu Panda 4",
        "year": 2024
      },
      {
        "title": "The Wild Robot",
        "year": 2024
      },
      {
        "title": "Dog Man",
        "year": 2025
      },
      {
        "title": "The Bad Guys 2",
        "year": 2025
      },
      {
        "title": "Forgotten Island",
        "year": 2026
      }
    ]
  },
  {
    "id": "illumination",
    "name": "Illumination",
    "color": "#ffd93d",
    "films": [
      {
        "title": "Despicable Me",
        "year": 2010
      },
      {
        "title": "Hop",
        "year": 2011
      },
      {
        "title": "The Lorax",
        "year": 2012
      },
      {
        "title": "Despicable Me 2",
        "year": 2013
      },
      {
        "title": "Minions",
        "year": 2015
      },
      {
        "title": "The Secret Life of Pets",
        "year": 2016
      },
      {
        "title": "Sing",
        "year": 2016
      },
      {
        "title": "Despicable Me 3",
        "year": 2017
      },
      {
        "title": "The Grinch",
        "year": 2018
      },
      {
        "title": "The Secret Life of Pets 2",
        "year": 2019
      },
      {
        "title": "Sing 2",
        "year": 2021
      },
      {
        "title": "Minions: The Rise of Gru",
        "year": 2022
      },
      {
        "title": "The Super Mario Bros. Movie",
        "year": 2023
      },
      {
        "title": "Migration",
        "year": 2023
      },
      {
        "title": "Despicable Me 4",
        "year": 2024
      },
      {
        "title": "The Super Mario Galaxy Movie",
        "year": 2026
      },
      {
        "title": "Minions & Monsters",
        "year": 2026
      }
    ]
  },
  {
    "id": "universal",
    "name": "Universal / Amblin (classic)",
    "color": "#b48cff",
    "films": [
      {
        "title": "An American Tail",
        "year": 1986
      },
      {
        "title": "The Land Before Time",
        "year": 1988
      },
      {
        "title": "An American Tail: Fievel Goes West",
        "year": 1991
      },
      {
        "title": "We're Back! A Dinosaur's Story",
        "year": 1993
      },
      {
        "title": "Balto",
        "year": 1995
      },
      {
        "title": "Curious George",
        "year": 2006
      },
      {
        "title": "The Tale of Despereaux",
        "year": 2008
      }
    ]
  },
  {
    "id": "fox",
    "name": "20th Century Fox",
    "color": "#ff6b8b",
    "films": [
      {
        "title": "FernGully: The Last Rainforest",
        "year": 1992
      },
      {
        "title": "Once Upon a Forest",
        "year": 1993
      },
      {
        "title": "The Pagemaster",
        "year": 1994
      },
      {
        "title": "Anastasia",
        "year": 1997
      },
      {
        "title": "Titan A.E.",
        "year": 2000
      },
      {
        "title": "The Simpsons Movie",
        "year": 2007
      },
      {
        "title": "Fantastic Mr. Fox",
        "year": 2009
      },
      {
        "title": "Isle of Dogs",
        "year": 2018
      },
      {
        "title": "The Bob's Burgers Movie",
        "year": 2022
      },
      {
        "title": "Ice Age: The Adventures of Buck Wild",
        "year": 2022
      }
    ]
  },
  {
    "id": "blue-sky",
    "name": "Blue Sky Studios",
    "color": "#6ee7b7",
    "films": [
      {
        "title": "Ice Age",
        "year": 2002
      },
      {
        "title": "Robots",
        "year": 2005
      },
      {
        "title": "Ice Age: The Meltdown",
        "year": 2006
      },
      {
        "title": "Horton Hears a Who!",
        "year": 2008
      },
      {
        "title": "Ice Age: Dawn of the Dinosaurs",
        "year": 2009
      },
      {
        "title": "Rio",
        "year": 2011
      },
      {
        "title": "Ice Age: Continental Drift",
        "year": 2012
      },
      {
        "title": "Epic",
        "year": 2013
      },
      {
        "title": "Rio 2",
        "year": 2014
      },
      {
        "title": "The Peanuts Movie",
        "year": 2015
      },
      {
        "title": "Ice Age: Collision Course",
        "year": 2016
      },
      {
        "title": "Ferdinand",
        "year": 2017
      },
      {
        "title": "Spies in Disguise",
        "year": 2019
      }
    ]
  },
  {
    "id": "mgm",
    "name": "MGM / United Artists",
    "color": "#e8b86b",
    "films": [
      {
        "title": "The Phantom Tollbooth",
        "year": 1970
      },
      {
        "title": "The Secret of NIMH",
        "year": 1982
      },
      {
        "title": "All Dogs Go to Heaven",
        "year": 1989
      },
      {
        "title": "The Pebble and the Penguin",
        "year": 1995
      },
      {
        "title": "All Dogs Go to Heaven 2",
        "year": 1996
      },
      {
        "title": "Igor",
        "year": 2008
      },
      {
        "title": "The Addams Family",
        "year": 2019
      },
      {
        "title": "The Addams Family 2",
        "year": 2021
      }
    ]
  },
  {
    "id": "sony",
    "name": "Sony Pictures Animation",
    "color": "#f472b6",
    "films": [
      {
        "title": "Open Season",
        "year": 2006
      },
      {
        "title": "Surf's Up",
        "year": 2007
      },
      {
        "title": "Cloudy with a Chance of Meatballs",
        "year": 2009
      },
      {
        "title": "Arthur Christmas",
        "year": 2011
      },
      {
        "title": "The Pirates! Band of Misfits",
        "year": 2012
      },
      {
        "title": "Hotel Transylvania",
        "year": 2012
      },
      {
        "title": "Cloudy with a Chance of Meatballs 2",
        "year": 2013
      },
      {
        "title": "Hotel Transylvania 2",
        "year": 2015
      },
      {
        "title": "Smurfs: The Lost Village",
        "year": 2017
      },
      {
        "title": "The Emoji Movie",
        "year": 2017
      },
      {
        "title": "The Star",
        "year": 2017
      },
      {
        "title": "Spider-Man: Into the Spider-Verse",
        "year": 2018
      },
      {
        "title": "Hotel Transylvania 3: Summer Vacation",
        "year": 2018
      },
      {
        "title": "The Mitchells vs. the Machines",
        "year": 2021
      },
      {
        "title": "Vivo",
        "year": 2021
      },
      {
        "title": "Hotel Transylvania: Transformania",
        "year": 2022
      },
      {
        "title": "Spider-Man: Across the Spider-Verse",
        "year": 2023
      },
      {
        "title": "KPop Demon Hunters",
        "year": 2025
      },
      {
        "title": "GOAT",
        "year": 2026
      }
    ]
  },
  {
    "id": "warner",
    "name": "Warner Bros.",
    "color": "#93c5fd",
    "films": [
      {
        "title": "Gay Purr-ee",
        "year": 1962
      },
      {
        "title": "Space Jam",
        "year": 1996
      },
      {
        "title": "Cats Don't Dance",
        "year": 1997
      },
      {
        "title": "Quest for Camelot",
        "year": 1998
      },
      {
        "title": "The Iron Giant",
        "year": 1999
      },
      {
        "title": "The Polar Express",
        "year": 2004
      },
      {
        "title": "Corpse Bride",
        "year": 2005
      },
      {
        "title": "Happy Feet",
        "year": 2006
      },
      {
        "title": "The Ant Bully",
        "year": 2006
      },
      {
        "title": "Legend of the Guardians: The Owls of Ga'Hoole",
        "year": 2010
      },
      {
        "title": "Happy Feet Two",
        "year": 2011
      },
      {
        "title": "The Lego Movie",
        "year": 2014
      },
      {
        "title": "Storks",
        "year": 2016
      },
      {
        "title": "The Lego Batman Movie",
        "year": 2017
      },
      {
        "title": "The Lego Ninjago Movie",
        "year": 2017
      },
      {
        "title": "Smallfoot",
        "year": 2018
      },
      {
        "title": "The Lego Movie 2: The Second Part",
        "year": 2019
      },
      {
        "title": "Scoob!",
        "year": 2020
      },
      {
        "title": "Space Jam: A New Legacy",
        "year": 2021
      },
      {
        "title": "DC League of Super-Pets",
        "year": 2022
      }
    ]
  },
  {
    "id": "paramount",
    "name": "Paramount / Nickelodeon",
    "color": "#fb923c",
    "films": [
      {
        "title": "Charlotte's Web",
        "year": 1973
      },
      {
        "title": "The Rugrats Movie",
        "year": 1998
      },
      {
        "title": "Rugrats in Paris: The Movie",
        "year": 2000
      },
      {
        "title": "Jimmy Neutron: Boy Genius",
        "year": 2001
      },
      {
        "title": "The Wild Thornberrys Movie",
        "year": 2002
      },
      {
        "title": "Hey Arnold! The Movie",
        "year": 2002
      },
      {
        "title": "Rugrats Go Wild",
        "year": 2003
      },
      {
        "title": "The SpongeBob SquarePants Movie",
        "year": 2004
      },
      {
        "title": "Barnyard",
        "year": 2006
      },
      {
        "title": "Rango",
        "year": 2011
      },
      {
        "title": "The SpongeBob Movie: Sponge Out of Water",
        "year": 2015
      },
      {
        "title": "Sherlock Gnomes",
        "year": 2018
      },
      {
        "title": "Wonder Park",
        "year": 2019
      },
      {
        "title": "The SpongeBob Movie: Sponge on the Run",
        "year": 2020
      },
      {
        "title": "Paws of Fury",
        "year": 2022
      },
      {
        "title": "Teenage Mutant Ninja Turtles: Mutant Mayhem",
        "year": 2023
      },
      {
        "title": "Transformers One",
        "year": 2024
      },
      {
        "title": "Smurfs",
        "year": 2025
      },
      {
        "title": "The SpongeBob Movie: Search for SquarePants",
        "year": 2025
      }
    ]
  },
  {
    "id": "laika",
    "name": "Laika",
    "color": "#a3e635",
    "films": [
      {
        "title": "Coraline",
        "year": 2009
      },
      {
        "title": "ParaNorman",
        "year": 2012
      },
      {
        "title": "The Boxtrolls",
        "year": 2014
      },
      {
        "title": "Kubo and the Two Strings",
        "year": 2016
      },
      {
        "title": "Missing Link",
        "year": 2019
      },
      {
        "title": "Wildwood",
        "year": 2026
      }
    ]
  },
  {
    "id": "live-action",
    "name": "Live-action classics",
    "color": "#d4d4d8",
    "films": [
      {
        "title": "The Wizard of Oz",
        "year": 1939
      },
      {
        "title": "Mary Poppins",
        "year": 1964
      },
      {
        "title": "Chitty Chitty Bang Bang",
        "year": 1968
      },
      {
        "title": "Bedknobs and Broomsticks",
        "year": 1971
      },
      {
        "title": "Willy Wonka & the Chocolate Factory",
        "year": 1971
      },
      {
        "title": "Pete's Dragon",
        "year": 1977
      },
      {
        "title": "Who Framed Roger Rabbit",
        "year": 1988
      },
      {
        "title": "Enchanted",
        "year": 2007
      },
      {
        "title": "Mary Poppins Returns",
        "year": 2018
      }
    ]
  }
];
export const studios = source.map(studio => ({ ...studio, films: studio.films.map((film, index): Film => ({...film, studioId: studio.id, id: studio.id + ':' + index})) }));
export const films = studios.flatMap(studio => studio.films);
export const filmById = new Map(films.map(film => [film.id, film]));
