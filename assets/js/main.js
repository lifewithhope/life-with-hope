
const messages = [
    "You are stronger than you think. 💚",
    "One small healthy choice can make a difference.",
    "Your diagnosis does not define your entire life.",
    "Progress is not perfection. Keep going.",
    "You deserve happiness, love, and beautiful moments.",
    "Take care of your body, but never forget your heart.",
    "Every sunrise is another opportunity to begin again.",
    "There is still life, purpose, and hope beyond CKD."
];

function newMessage() {
    const randomIndex = Math.floor(
        Math.random() * messages.length
    );

    document.getElementById("dailyMessage").innerText =
        messages[randomIndex];
}
