const split = (text: string) => text.split(" ");
const phrases = (text: string) => text.split(", ");

/** Invented people. First and last names are put together by chance. */
export const people = {
  indian: {
    first: split("Aarav Aditi Ananya Arjun Asha Bhavna Deepak Divya Farhan Gauri Harish Imran Ishita Jaya Karan Kavya Lakshmi Manoj Meera Mohan Naina Nikhil Nisha Omkar Pooja Pranav Priya Rahul Ravi Rekha Rohan Sana Sandeep Sneha Suresh Tanvi Uma Varun Vikram Zoya"),
    last: split("Agarwal Ahmed Banerjee Bhat Chopra Das Desai Fernandes Gill Gupta Iyer Jain Joshi Kapoor Khan Kulkarni Kumar Mehta Menon Mishra Nair Naidu Patel Pillai Rao Reddy Saxena Shah Sharma Shetty Singh Sinha Verma Yadav"),
    cities: split("Ahmedabad Bengaluru Bhopal Bhubaneswar Chandigarh Chennai Coimbatore Delhi Guwahati Hyderabad Indore Jaipur Kochi Kolkata Lucknow Madurai Mumbai Mysuru Nagpur Nashik Patna Pune Ranchi Surat Thiruvananthapuram Vadodara Varanasi Vijayawada"),
    country: "India",
    phone: "+91 9#### #####",
  },
  world: {
    first: split("Adam Aiko Alice Amara Anna Ben Bruno Carlos Chloe Clara Daniel Elena Emma Felix Fatima Grace Hugo Ines Ivan Jonas Kofi Lars Leila Liam Lina Lucas Maria Mateo Mei Nadia Noah Olivia Omar Oscar Rosa Sofia Tariq Theo Yuki Zara"),
    last: split("Adeyemi Andersen Bauer Becker Brown Castro Costa Diallo Dubois Evans Fischer Garcia Haddad Hansen Ito Jensen Kim Kowalski Larsen Lopez Martin Mensah Moreau Novak Okafor Park Petrov Ricci Rossi Santos Sato Schmidt Silva Smith Suzuki Tanaka Weber Wilson Wong Young"),
    cities: phrases("Accra, Amsterdam, Bangkok, Barcelona, Berlin, Bogota, Buenos Aires, Cairo, Cape Town, Copenhagen, Dublin, Istanbul, Jakarta, Kyoto, Lagos, Lima, Lisbon, London, Madrid, Melbourne, Mexico City, Milan, Montreal, Nairobi, Osaka, Oslo, Paris, Prague, Rome, Seoul, Singapore, Sydney, Toronto, Vienna, Warsaw, Zurich"),
    country: "",
    phone: "+00 ### ### ####",
  },
} as const;

export const companies = { first: phrases("Blue Kettle, Green Lane, Morning, Paper Boat, Red Brick, River, Seven Hills, Silver Leaf, Small Lamp, Stone Bridge, Sunday, Three Mango, Tin Roof, Two Wheel, Yellow Door"), last: split("Books Cafe Foods Garage Labs Logistics Media Motors Studio Supplies Textiles Tools Traders Travels Works") };
export const jobs = phrases("Accountant, Baker, Carpenter, Chef, Data analyst, Designer, Driver, Electrician, Farmer, Mechanic, Nurse, Office manager, Pharmacist, Photographer, Product manager, Sales manager, Software developer, Support agent, Tailor, Teacher, Test engineer, Translator, Waiter, Writer");
export const products = phrases("Blue notebook, Brass lamp, Canvas bag, Clay mug, Cotton scarf, Desk clock, Filter coffee, Garden gloves, Ginger tea, Glass jar, Masala mix, Paper kite, Pencil set, Rain umbrella, Running shoes, Steel bottle, Tea strainer, Tin box, Wall map, Wooden spoon");
export const nouns = split("bridge coffee garden kitchen letter market monsoon morning notebook office paper river road school shop street table train tree window");
export const verbs = split("answers builds carries checks cleans counts draws fixes follows knows moves needs opens paints reads sells sends shows takes writes");
export const adjectives = split("bright busy calm careful clean cold early empty fast fresh gentle happy heavy late little long new old quiet slow small warm");
