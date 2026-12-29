"""Rules evaluated against the current turn only."""

import re

DEV = re.compile("[ऀ-ॿ]")
CODING = re.compile(
    r"\b(?:debug|refactor|coding|javascript|typescript|python script|sql query|write (?:me )?(?:a |some )?(?:python|code|function|program|script)|generate code|code (?:for|likho|banao))\b|कोड लिख|कोड लिह",
    re.IGNORECASE,
)
TRANSLATE = re.compile(
    r"\b(?:translate|translation|reply in|answer in|respond in)\b|अनुवाद|भाषांतर",
    re.IGNORECASE,
)
GREET = re.compile(
    r"(?:hi+|hey+|hello+|good (?:morning|afternoon|evening)|namaste|namaskar|नमस्ते|नमस्कार|हाय|हैलो|हॅलो)(?: (?:there|genie|karo|bhai|ji))?",
    re.IGNORECASE,
)


def language(text):
    if DEV.search(text):
        return (
            "mr"
            if re.search(
                "आहे|मला|माझ|आजच|उद्या|मराठी|काय|करा|नमस्कार|धन्यवाद मित्रा|हॅलो", text
            )
            else "hi"
        )
    if re.search(
        r"\b(?:kya|kaise|kaisa|hai|hain|hoon|mera|meri|mujhe|bhai|ji|kal|aaj|namaste|yaad|karo|baje|aur|batao|chahiye|dhanyavaad)\b",
        text,
        re.IGNORECASE,
    ):
        return "hinglish"
    return "en"


def localized(text, en, hi, mr, hinglish):
    return {"en": en, "hi": hi, "mr": mr, "hinglish": hinglish}[language(text)]


def quick(text, spoken=None):
    q = text.lower().strip(" \t\n,.!?।")
    if TRANSLATE.search(q):
        return None
    if q in {
        "who are you",
        "what is your name",
        "what's your name",
        "what’s your name",
        "who is genie",
    }:
        return "I’m Genie, Karo’s AI assistant. I can answer questions, plan your day and help you draft messages."
    if GREET.fullmatch(q):
        if spoken == "mr-IN":
            return "नमस्कार! आज मी तुम्हाला कशी मदत करू?"
        if spoken == "hi-IN":
            return "नमस्ते! आज मैं आपकी क्या मदद करूँ?"
        if spoken == "en-IN":
            return "Hi! How can I help you today?"
        return localized(
            q,
            "Hi! How can I help you today?",
            "नमस्ते! आज मैं आपकी क्या मदद करूँ?",
            "नमस्कार! आज मी तुम्हाला कशी मदत करू?",
            "Hi! Aaj main aapki kaise madad karun?",
        )
    if q in {"thanks", "thank you", "thank you so much", "धन्यवाद", "dhanyavaad"}:
        return localized(
            q, "You’re welcome!", "आपका स्वागत है!", "स्वागत आहे!", "Khushi hui!"
        )
    if q in {"bye", "goodbye", "see you"}:
        return "Goodbye! Have a good day."
    if CODING.search(q) and not re.search(r"^(schedule|plan|remind|book)\b", q):
        return localized(
            q,
            "I can help with general questions and planning, but I don’t provide coding assistance.",
            "मैं सामान्य सवालों और योजना बनाने में मदद कर सकता हूँ। कोडिंग में मदद उपलब्ध नहीं है।",
            "मी सामान्य प्रश्न आणि नियोजनात मदत करू शकतो. कोडिंगसाठी मदत उपलब्ध नाही.",
            "Main general sawaalon aur planning mein madad kar sakta hoon. Coding support available nahi hai.",
        )
    if re.fullmatch(r"remind me(?: today| tomorrow)?", q):
        return "What should I remind you about?"
    return None


def instruction(text, spoken=None):
    if TRANSLATE.search(text):
        return "Follow the requested translation or response language."
    if spoken:
        return {
            "hi-IN": "Reply in Hindi.",
            "mr-IN": "Reply in Marathi.",
            "en-IN": "Reply in English.",
        }[spoken]
    return {
        "hi": "Reply in the current message’s Devanagari language, distinguishing Hindi and Marathi.",
        "mr": "Match the current message’s language in Devanagari, distinguishing Marathi and Hindi.",
        "hinglish": "Use conversational Hinglish in Latin script.",
        "en": "Match the current message only, including its script. Use English if ambiguous.",
    }[language(text)]
