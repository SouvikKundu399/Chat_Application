const names = [
    "Aarav",
    "Vivaan",
    "Aditya",
    "Arjun",
    "Krishna",
    "Rohan",
    "Rahul",
    "Karan",
    "Aman",
    "Siddharth",
    "Ankit",
    "Priyanshu",
    "Ayush",
    "Harsh",
    "Yash",
    "Ritika",
    "Ananya",
    "Priya",
    "Sneha",
    "Neha",
    "Pooja",
    "Aditi",
    "Kavya",
    "Meera",
    "Ishita"
];

const phoneNumbers = [
    "9876543210",
    "9876543211",
    "9876543212",
    "9876543213",
    "9876543214",
    "9876543215",
    "9876543216",
    "9876543217",
    "9876543218",
    "9876543219",
    "9876543220",
    "9876543221",
    "9876543222",
    "9876543223",
    "9876543224",
    "9876543225",
    "9876543226",
    "9876543227",
    "9876543228",
    "9876543229",
    "9876543230",
    "9876543231",
    "9876543232",
    "9876543233",
    "9876543234"
];

const emails = [
    "alex.johnson@gmail.com",
    "emma.smith@gmail.com",
    "liam.wilson@gmail.com",
    "olivia.brown@gmail.com",
    "noah.davis@gmail.com",
    "ava.miller@gmail.com",
    "william.moore@gmail.com",
    "sophia.taylor@gmail.com",
    "james.anderson@gmail.com",
    "isabella.thomas@gmail.com",
    "benjamin.jackson@gmail.com",
    "mia.white@gmail.com",
    "lucas.harris@gmail.com",
    "charlotte.martin@gmail.com",
    "henry.thompson@gmail.com",
    "amelia.garcia@gmail.com",
    "alexander.martinez@gmail.com",
    "harper.robinson@gmail.com",
    "daniel.clark@gmail.com",
    "evelyn.rodriguez@gmail.com",
    "matthew.lewis@gmail.com",
    "abigail.lee@gmail.com",
    "jack.walker@gmail.com",
    "ella.hall@gmail.com",
    "sebastian.allen@gmail.com",
    "scarlett.young@gmail.com",
    "owen.king@gmail.com",
    "grace.wright@gmail.com",
    "samuel.scott@gmail.com",
    "chloe.green@gmail.com",
    "david.baker@gmail.com",
    "victoria.adams@gmail.com",
    "joseph.nelson@gmail.com",
    "lily.carter@gmail.com",
    "logan.mitchell@gmail.com",
    "zoey.perez@gmail.com",
    "elijah.roberts@gmail.com",
    "hannah.turner@gmail.com",
    "gabriel.phillips@gmail.com",
    "nora.campbell@gmail.com",
    "julian.parker@gmail.com",
    "aria.evans@gmail.com",
    "levi.edwards@gmail.com",
    "penelope.collins@gmail.com",
    "isaac.stewart@gmail.com",
    "layla.sanchez@gmail.com",
    "dylan.morris@gmail.com",
    "aurora.rogers@gmail.com",
    "carter.reed@gmail.com",
    "stella.cook@gmail.com"
];

const getYourName = () => {
    const randomIndex = Math.floor(Math.random() * names.length);
    return names[randomIndex];
}

const getPhoneNum = () => {
    const randomIndex = Math.floor(Math.random() * phoneNumbers.length);
    return phoneNumbers[randomIndex];
}

const getEmail = () => {
    const randomIndex = Math.floor(Math.random() * emails.length);
    return emails[randomIndex];
}

export { getYourName, getPhoneNum, getEmail };

