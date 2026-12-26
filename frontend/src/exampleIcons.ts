import {
  Apple, Armchair, Baby, Backpack, Banana, Bean, Bed, Beef, Bell, Bike, Bird, BookOpen, BookOpenText,
  Bot, Box, BrickWall, Brush, Bug, Building2, Bus, Cake, Camera, Car, Carrot, Castle, Cat, Cherry,
  Citrus, Clock, Cloud, Coffee, Coins, Computer, Cookie, CookingPot, CreditCard, Crown, Cuboid, CupSoda,
  Dog, DoorClosed, DoorOpen, Droplet, Droplets, Drum, Egg, Feather, File, Flag, Flower2, Footprints,
  Gamepad2, Gift, GlassWater, GraduationCap, Grape, Guitar, Hamburger, Hammer, Handshake, Hourglass,
  House, Image, KeyRound, Keyboard, Lamp, Landmark, Laptop, Lasso, Leaf, Library, Lock, Mail, Map,
  Milk, Monitor, Mountain, MountainSnow, Music, Music2, Notebook, Orbit, PaintBucket, Palette, Panda,
  PawPrint, Pen, Pencil, PersonStanding, Piano, Pizza, Plane, Pocket, Presentation, Puzzle, Rabbit, Rat,
  Rocket, Rose, Sailboat, Salad, Sandwich, School, Shell, Ship, Shirt, ShoppingBag, ShoppingBasket,
  Signpost, Smartphone, Snowflake, Sofa, Soup, Sprout, Star, Stethoscope, Store, Sword, Ticket,
  TowerControl, ToyBrick, Tractor, TrainFront, TreeDeciduous, TreePalm, Trees, Truck, Turtle, Umbrella,
  UserRound, UsersRound, Utensils, UtensilsCrossed, Volleyball, Wallet, Waves, Wheat, Wrench,
  MessageSquareText, createLucideIcon, type LucideIcon,
} from 'lucide-react'
import type { Trial } from './data'

// Small line drawings for objects without a matching Lucide symbol.
const outline = (name:string, d:string)=>createLucideIcon(name,[['path',{d,key:'outline'}]])

const Honey = outline('honey', 'M6 3h12v4H6z M7 7c0 3-3 3-3 7v3a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4v-3c0-4-3-4-3-7 M5 12h4v3a2 2 0 0 0 4 0v-3h6')
const Kite = outline('kite', 'M12 2 4 8l8 9 8-9z M4 8h16 M12 2v15c0 5-6 0-8 5')
const Butterfly = outline('butterfly', 'M12 10C4 0 0 4 4 11l2 2c-6 7 3 11 6 2 3 9 12 5 6-2l2-2c4-7 0-11-8-1v5 M10 3l2 3 2-3')
const Peach = outline('peach', 'M12 8C1 2-1 18 12 22 25 18 23 2 12 8c3 2 3 6 1 9 M12 7q0-5 7-5-1 5-7 5L8 3')
const Bread = outline('bread', 'M4 20V10C0 8 2 3 7 3h10c5 0 7 5 3 7v10z M4 11h3 M17 11h3')
const Bowl = outline('bowl', 'M2 10h20c-1 6-5 9-10 9S3 16 2 10Z M7 20h10 M12 10l8-7')
const Butter = outline('butter', 'M2 16h20 M4 16v-6l6-5h10v11 M4 10h10l6-5 M14 10v6 M4 19h16')
const Cheese = outline('cheese', 'M3 12 15 4q6 2 6 8v8H3v-8h18 M8 16h.1 M16 15h.1 M12 9h.1')
const Chocolate = outline('chocolate', 'M6 2h12v20H6z M12 2v10 M6 7h12 M6 15l12-5 M6 15l6 3 6-8')
const Salt = outline('salt', 'M8 8V5a4 3 0 0 1 8 0v3l3 11q0 2-2 2H7q-2 0-2-2L8 8h8 M9 16h.1 M13 13h.1 M15 18h.1')
const Rock = outline('rock', 'M2 16 5 8l8-5 6 4 3 10-7 4-10-1z M5 8l8 3 6-4 M13 11l2 10')
const Pear = outline('pear', 'M12 6c-4 0-3 4-6 7-4 6 2 9 6 8 4 1 10-2 6-8-3-3-2-7-6-7Zm0 0 2-4 M13 4q6-2 7 3-5 1-7-3')
const Plum = outline('plum', 'M12 7a7 8 0 1 0 .1 0z M12 7q-1-5 6-5-1 5-6 5 M10 10q-3 3-1 6')
const Berry = outline('berry', 'M12 7C-6 3 6 22 12 22S30 3 12 7ZM7 3l5 4 5-4 M12 2v5 M8 12h.1 M16 12h.1 M12 16h.1')
const Melon = outline('melon', 'M2 8a10 10 0 0 0 20 0Z M5 8a7 7 0 0 0 14 0 M10 11h.1 M14 11h.1')
const Pineapple = outline('pineapple', 'M12 7a7 8 0 1 0 .1 0 M8 8 6 3l6 3 5-4-1 6 M6 11l10 10 M11 8l7 7 M6 16l8-8 M9 21l9-10')
const Tomato = outline('tomato', 'M12 7c-13-3-12 14 0 14S25 4 12 7ZM12 3v4l-4 4 M7 5l5 2 5-2 M12 7l4 4')
const Potato = outline('potato', 'M9 5C14-1 24 6 20 12s-7 11-13 9C-1 19 3 12 9 5Z M13 7h.1 M16 12h.1 M8 15h.1')
const Onion = outline('onion', 'M12 5c0 3-8 4-8 10a8 7 0 0 0 16 0c0-6-8-7-8-10L9 2 M15 2l-3 3 M12 10q-5 6 0 12')
const Pepper = outline('pepper', 'M19 7Q10 3 10 10q0 7-8 9 12 3 17-6 2-4 0-6z M17 7q-1-5 5-5')
const Mushroom = outline('mushroom', 'M2 13a10 10 0 0 1 20 0Z M10 13l-2 8h8l-2-8 M8 9h.1 M13 6h.1 M16 10h.1')
const Pumpkin = outline('pumpkin', 'M12 6C-1 1-1 25 12 21 25 25 25 1 12 6Z M12 6c-6 3-6 13 0 15 6-2 6-12 0-15q0-4 3-4')
const Taco = outline('taco', 'M2 17c0-14 17-14 17 0Z M8 7q4-6 8-1 6-1 5 6l1 5h-3 M7 13h.1 M11 10h.1 M14 14h.1')
const Pie = outline('pie', 'M2 13h20l-3 7H5z M3 13q1-6 9-6t9 6 M9 7l-2 4 M15 7l2 4 M12 4V2')
const Pancake = outline('pancake', 'M3 8a9 4 0 1 0 18 0A9 4 0 1 0 3 8 M3 8v9c0 5 18 5 18 0V8 M3 13c0 5 18 5 18 0 M11 8h2')
const Bottle = outline('bottle', 'M9 3h6 M10 3v4c0 3-4 3-4 7v7h12v-7c0-4-4-4-4-7V3 M6 14h12')
const Kettle = outline('kettle', 'M5 10q-2-8 6-8t6 8 M5 10h12l2 10H3z M17 13l5-3-4 7 M9 7h4')
const Jar = outline('jar', 'M6 3h12v4H6z M7 7l-2 4v8q0 2 2 2h10q2 0 2-2v-8l-2-4 M5 12h14 M5 17h14')
const Hoof = outline('hoof', 'M7 3c-7 6-5 18 5 18S24 9 17 3l-3 2c5 7 3 12-2 12S5 12 10 5Z M6 11h.1 M18 11h.1 M12 19h.1')
const Goat = outline('goat', 'M8 7 5 2q-1 6 3 8 M16 7l3-5q1 6-3 8 M7 9q5-4 10 0l5-1-2 4h-3l-2 6-3 4-3-4-2-6H4L2 8z M11 16h2')
const Cow = outline('cow', 'M7 6 4 3v4l-2 1q0 4 4 4l1 5 M17 6l3-3v4l2 1q0 4-4 4l-1 5 M5 8q7-5 14 0 M10 14h4a5 4 0 0 1 0 8h-4a5 4 0 0 1 0-8 M9 11h.1 M15 11h.1 M10 18h.1 M14 18h.1')
const Pig = outline('pig', 'M6 8 4 3l6 2h4l6-2-2 5c7 11-2 13-6 13S-1 19 6 8Z M8 15a4 3 0 1 0 8 0 4 3 0 1 0-8 0 M8 10h.1 M16 10h.1')
const Bear = outline('bear', 'M6 8C0 8 3 0 8 4l1 2h6l1-2c5-4 8 4 2 4 6 8 0 13-6 13S0 16 6 8Z M9 12h.1 M15 12h.1 M11 16l1 1 1-1')
const Elephant = outline('elephant', 'M8 8C1 0-1 20 8 16 M16 8c7-8 9 12 0 8 M17 12q0-9-5-9t-5 9q0 3 3 4v3q0 4 5 2 M14 19v-3l3-4 M10 11h.1 M14 11h.1')
const Dolphin = outline('dolphin', 'M2 14q3-8 10-8l-1-3q4 0 6 4 5 3 4 10l1 3-4-2-3 2 2-4q-1-5-6-4l-4 4 1-4Z M7 10h.1')
const Whale = outline('whale', 'M17 11c0-7-14-6-14 3 0 8 15 10 16-4l3-5q-5 0-5 6Z M17 10q0-7-5-7l2 4 M7 13h.1 M4 17h5')
const Fin = outline('fin', 'M2 17c7-2 8-8 6-14q9 3 10 14 M2 20q3-3 6 0t6 0 6 0')
const Frog = outline('frog', 'M5 10c-4-6 4-10 6-4h2c2-6 10-2 6 4 8 14-22 14-14 0Z M8 8h.1 M16 8h.1 M8 14q4 4 8 0')
const Snake = outline('snake', 'M3 19q2 3 6 1l8-5c4-3 0-7-3-5l-5 3c-5 2-7-3-4-5l7-4 M12 4c1-3 10-2 8 1s-8 3-8-1 M20 5l2 1')
const Crab = outline('crab', 'M5 15a7 5 0 1 0 14 0A7 5 0 1 0 5 15 M5 14 2 9V4l3 3 3-3v5l-3 3 M19 14l3-5V4l-3 3-3-3v5l3 3 M5 17l-3 3 M19 17l3 3 M10 9V8 M14 9V8')
const Bee = outline('bee', 'M5 14a8 5 0 1 0 16 0 8 5 0 1 0-16 0 M2 14h3 M10 10v8 M15 10v8 M12 9C-2 9 8-5 12 9c4-14 14 0 0 0 M18 13h.1')
const Table = outline('table', 'M2 6h20v4H2z M5 10v10 M19 10v10 M5 14h14')
const Pillow = outline('pillow', 'M3 6q-1-3 3-1 6 2 12 0 4-2 3 1-1 6 0 12 1 3-3 1-6-2-12 0-4 2-3-1 1-6 0-12Z M6 9l2 2 M16 13l2 2')
const Shelf = outline('shelf', 'M4 3h16v18H4z M4 12h16 M8 6v6 M12 6v6 M15 7l2 5 M9 17h6')
const Mirror = outline('mirror', 'M4 10a8 8 0 1 0 16 0 8 8 0 1 0-16 0 M12 18v4 M8 22h8 M9 10l3-3 M12 13l3-3')
const Window = outline('window', 'M4 3h16v18H4z M12 3v18 M4 12h16 M2 21h20')
const Floor = outline('floor', 'M3 4h18v16H3z M9 4 7 20 M15 4l2 16 M3 11h18')
const Candle = outline('candle', 'M7 10h10v11H7Z M12 10V8c-5 0-2-4 0-6 2 2 5 6 0 6 M7 14h4v3')
const Towel = outline('towel', 'M2 5h20 M6 5v16h10V5q3 0 3 3v9h-3 M6 17h10')
const Comb = outline('comb', 'M3 5h18v4H3z M3 9v9 M6 9v9 M9 9v9 M12 9v9 M15 9v9 M18 9v9 M21 9v9')
const Nail = outline('nail', 'M3 21 13 6l5 5Z M11 4l9 9 M14 2l8 8')
const Dress = outline('dress', 'M8 3v5l2 3-5 10h14l-5-10 2-3V3 M8 5q4 4 8 0 M10 11h4')
const Skirt = outline('skirt', 'M7 4h10v4l4 12H3L7 8Z M7 8h10 M10 9l-1 10 M14 9l1 10')
const Hat = outline('hat', 'M5 14 8 5h8l3 9 M6 11h12 M2 16a10 3 0 1 0 20 0 10 3 0 1 0-20 0')
const Sock = outline('sock', 'M9 3h10v12L9 21c-5 3-9-4-4-7l4-2Z M9 7h10 M14 18q-1-6 5-6')
const Glove = outline('glove', 'M7 20v-3l-4-6q1-3 4 0V6a5.5 4 0 0 1 11 0v7l-2 4v3Z M7 17h9')
const Belt = outline('belt', 'M2 9h6v6H2z M8 7h8v10H8z M16 9h6v6h-6 M8 12h4')
const Boot = outline('boot', 'M5 3h10l-1 9 6 3q2 1 1 5H4v-5l2-3Z M5 7h9 M4 17h17')
const Button = outline('button', 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M9 9h.4 M9 15h.4 M15 9h.4 M15 15h.4')
const Wood = outline('wood', 'M3 9a5 6 0 1 0 10 6A5 6 0 1 0 3 9Z M6 11a2 2 0 1 0 4 2 2 2 0 1 0-4-2 M5 7l10-4c7-2 10 10 4 12l-9 4 M14 8l5-2')
const Zebra = outline('zebra', 'M5 21q0-5 4-9l-5 1-2-3 7-5V2l4 2q8 2 8 17 M11 8l3 2 M15 5l3 4 M11 13l4 2 M8 17l5 2 M7 8h.1')
const Lizard = outline('lizard', 'M2 21q6 0 8-7 1-4 5-5c0-6 7-8 7-6s-1 6-5 7q-1 5-6 6 M13 9l-3-3 1-3 M16 12l3 3 3-1 M9 14l-2-3-4 1 M11 16l2 3-1 3')
const Road = outline('road', 'M9 3 3 21 M15 3l6 18 M12 5v2 M12 11v3 M12 18v3')
const Bridge = outline('bridge', 'M2 17h20 M4 21V4 M20 21V4 M4 6q8 11 16 0 M8 10v7 M12 12v5 M16 10v7')
const Wheel = outline('wheel', 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M6 12a6 6 0 1 0 12 0 6 6 0 1 0-12 0 M12 6v6l5 3 M12 12l-5 3')
const Ring = outline('ring', 'M5 15a7 7 0 1 0 14 0 7 7 0 1 0-14 0 M12 8 7 4l2-2h6l2 2Z')
const Spoon = outline('spoon', 'M12 14c-6 0-6-12 0-12s6 12 0 12v8')
const Beach = outline('beach', 'M3 11a9 8 0 1 1 18 0Z M12 3q-7 8 0 8V3q7 8 0 8v9 M3 22q4-6 18 0')
const Dragon = outline('dragon', 'M3 19 5 8l-1-6 6 4 7-3-3 5 8 7-3 4-7-3-5 5 M13 11h.1 M17 15h.1 M5 10 2 9 M4 14H2')
const Penguin = outline('penguin', 'M5 17C3-2 21-2 19 17q-7 8-14 0Z M8 18q4-15 8 0 M10 7h.1 M14 7h.1 M11 10l1 1 1-1 M8 20l-3 2 M16 20l3 2')
const Owl = outline('owl', 'M4 3l5 3h6l5-3v10c0 11-16 11-16 0Z M6 11a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M12 11a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M11 15l1 2 1-2')
const Tulip = outline('tulip', 'M5 3l4 4 3-5 3 5 4-4v5a7 7 0 0 1-14 0Z M12 15v7q-6-1-8-5 M12 22q6-1 8-5')
const Chest = outline('chest', 'M3 20V9a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v11Z M3 11h18 M8 4v16 M16 4v16 M12 13v2')
const Balloon = outline('balloon', 'M5 9a7 7 0 1 1 14 0c0 4-4 8-7 8s-7-4-7-8Z M12 17l-2 2h4l-2-2q3 4-1 5 M9 8l1-2')
const Peanut = outline('peanut', 'M5 11c5-2 3-6 7-8 9-4 13 7 6 10-5 2-3 6-7 8-8 4-12-7-6-10Z M13 7q2-2 4 0 M7 15l2 2')
const Muffin = outline('muffin', 'M6 12 8 21h8l2-9 M5 12C0 10 3 5 7 6q5-8 10 0c4-1 7 4 2 6Z M12 12v5 M9 8h.1 M14 6h.1')
const Pearl = outline('pearl', 'M3 14c1-10 4-8 6-9q3-5 6 0c2 1 5-1 6 9 M2 14q10 16 20 0Z M8 14a4 4 0 1 1 8 0')

const nounIcons:Record<string,LucideIcon> = {
  water:Droplets, tea:Coffee, milk:Milk, juice:GlassWater, coffee:Coffee, lemonade:CupSoda,
  cocoa:Coffee, soda:CupSoda, cider:GlassWater, matcha:Coffee, espresso:Coffee, cola:CupSoda,
  bread:Bread, rice:Bowl, honey:Honey, pizza:Pizza, pasta:Utensils, soup:Soup, cheese:Cheese,
  butter:Butter, chocolate:Chocolate, fruit:Apple, meat:Beef, sugar:Cuboid, salt:Salt,
  flour:Wheat, oil:Droplet, sand:Hourglass, snow:Snowflake, wood:Wood, paper:File, music:Music,

  book:BookOpen, stone:Rock, flower:Flower2, key:KeyRound, apple:Apple, cup:Coffee, shell:Shell,
  map:Map, boat:Sailboat, chair:Armchair, coin:Coins, lamp:Lamp, pear:Pear, pen:Pen, bag:ShoppingBag,
  seed:Sprout, banana:Banana, orange:Citrus, lemon:Citrus, lime:Citrus, peach:Peach, plum:Plum,
  grape:Grape, berry:Berry, cherry:Cherry, melon:Melon, coconut:TreePalm, pineapple:Pineapple,
  tomato:Tomato, potato:Potato, carrot:Carrot, onion:Onion, bean:Bean, pepper:Pepper,
  mushroom:Mushroom, pumpkin:Pumpkin, egg:Egg, sandwich:Sandwich, burger:Hamburger, taco:Taco,
  cake:Cake, cookie:Cookie, pie:Pie, pancake:Pancake, bowl:Bowl, plate:Utensils, fork:Utensils,
  knife:UtensilsCrossed, bottle:Bottle, glass:GlassWater, mug:Coffee, pan:CookingPot, pot:CookingPot,
  kettle:Kettle, jar:Jar, basket:ShoppingBasket,

  dog:Dog, cat:Cat, bird:Bird, rabbit:Rabbit, horse:Hoof, cow:Cow, goat:Goat, pig:Pig,
  chicken:Bird, duck:Bird, goose:Bird, mouse:Rat, fox:PawPrint, wolf:PawPrint, bear:Bear,
  lion:PawPrint, tiger:PawPrint, elephant:Elephant, monkey:PawPrint, panda:Panda, dolphin:Dolphin,
  whale:Whale, shark:Fin, turtle:Turtle, frog:Frog, snake:Snake, lizard:Lizard, crab:Crab,
  bee:Bee, butterfly:Butterfly, ant:Bug, spider:Bug,

  table:Table, bed:Bed, pillow:Pillow, blanket:Bed, sofa:Sofa, desk:Table, shelf:Shelf, mirror:Mirror,
  window:Window, door:DoorClosed, wall:BrickWall, floor:Floor, clock:Clock, box:Box, candle:Candle,
  towel:Towel, brush:Brush, comb:Comb, rope:Lasso, tool:Wrench, hammer:Hammer, nail:Nail,
  lock:Lock, bucket:PaintBucket, shirt:Shirt, dress:Dress, skirt:Skirt, coat:Shirt, hat:Hat,
  shoe:Footprints, sock:Sock, glove:Glove, belt:Belt, jacket:Shirt, boot:Boot, button:Button,
  pocket:Pocket, backpack:Backpack, umbrella:Umbrella, wallet:Wallet,

  pencil:Pencil, notebook:Notebook, letter:Mail, card:CreditCard, story:BookOpenText, poem:Feather,
  song:Music, picture:Image, photo:Image, camera:Camera, phone:Smartphone, computer:Computer,
  laptop:Laptop, keyboard:Keyboard, screen:Monitor, game:Gamepad2, toy:ToyBrick, ball:Volleyball,
  doll:Baby, puzzle:Puzzle, guitar:Guitar, piano:Piano, flute:Music2, violin:Music2,
  friend:Handshake, child:PersonStanding, baby:Baby, teacher:Presentation, student:GraduationCap,
  doctor:Stethoscope, farmer:Tractor, artist:Palette, brother:UsersRound, sister:UsersRound,
  mother:UserRound, father:UserRound, family:UsersRound, person:UserRound, neighbor:UsersRound, guest:UserRound,
  house:House, room:DoorOpen, school:School, store:Store, park:TreeDeciduous, garden:Flower2,
  farm:Tractor, city:Building2, village:House, street:Signpost, road:Road, bridge:Bridge,
  tower:TowerControl, castle:Castle, museum:Landmark, library:Library, car:Car, bus:Bus, bike:Bike,
  train:TrainFront, plane:Plane, ship:Ship, truck:Truck, wheel:Wheel, tree:TreeDeciduous,
  leaf:Leaf, plant:Sprout, rose:Rose, hill:Mountain, mountain:MountainSnow, river:Waves, lake:Waves,

  drum:Drum, kite:Kite, bell:Bell, star:Star, ring:Ring, spoon:Spoon, cloud:Cloud, island:TreePalm,
  ocean:Waves, beach:Beach, forest:Trees, rock:Rock, planet:Orbit, rocket:Rocket, robot:Bot,
  dragon:Dragon, penguin:Penguin, zebra:Zebra, parrot:Bird, owl:Owl, tulip:Tulip, chest:Chest,
  crown:Crown, sword:Sword, ticket:Ticket, gift:Gift, flag:Flag, balloon:Balloon, peanut:Peanut,
  salad:Salad, muffin:Muffin, pearl:Pearl,
}

export function exampleIcon(row:Trial) {
  // The three dictionary cards can arrive in any order. Each noun key
  // lists its singular first, including irregular pairs such as mouse/mice.
  for(const [entry] of row.cards) {
    const noun = entry.split('/')[0]
    if(Object.hasOwn(nounIcons,noun)) return nounIcons[noun]
  }
  return MessageSquareText
}
