import { ZODIAC_DATA } from "../constants";

export const removeAccents = (str) => {
    return str.normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d").replace(/Đ/g, "D")
        .toUpperCase();
};

export const getZodiacSign = (day, month) => {
    if ((month == 1 && day <= 19) || (month == 12 && day >= 22)) return ZODIAC_DATA.Capricorn;
    if ((month == 1 && day >= 20) || (month == 2 && day <= 18)) return ZODIAC_DATA.Aquarius;
    if ((month == 2 && day >= 19) || (month == 3 && day <= 20)) return ZODIAC_DATA.Pisces;
    if ((month == 3 && day >= 21) || (month == 4 && day <= 19)) return ZODIAC_DATA.Aries;
    if ((month == 4 && day >= 20) || (month == 5 && day <= 20)) return ZODIAC_DATA.Taurus;
    if ((month == 5 && day >= 21) || (month == 6 && day <= 20)) return ZODIAC_DATA.Gemini;
    if ((month == 6 && day >= 21) || (month == 7 && day <= 22)) return ZODIAC_DATA.Cancer;
    if ((month == 7 && day >= 23) || (month == 8 && day <= 22)) return ZODIAC_DATA.Leo;
    if ((month == 8 && day >= 23) || (month == 9 && day <= 22)) return ZODIAC_DATA.Virgo;
    if ((month == 9 && day >= 23) || (month == 10 && day <= 22)) return ZODIAC_DATA.Libra;
    if ((month == 10 && day >= 23) || (month == 11 && day <= 21)) return ZODIAC_DATA.Scorpio;
    if ((month == 11 && day >= 22) || (month == 12 && day <= 21)) return ZODIAC_DATA.Sagittarius;
    return ZODIAC_DATA.Aries;
};