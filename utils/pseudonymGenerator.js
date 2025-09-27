const adjectives = [
  'Brave', 'Calm', 'Bright', 'Swift', 'Gentle', 'Kind', 'Wise', 'Bold',
  'Peaceful', 'Cheerful', 'Strong', 'Quiet', 'Friendly', 'Happy', 'Smart',
  'Creative', 'Patient', 'Honest', 'Loyal', 'Confident', 'Curious', 'Thoughtful',
  'Resilient', 'Determined', 'Optimistic', 'Compassionate', 'Adventurous', 'Inspiring'
];

const animals = [
  'Panda', 'Dolphin', 'Butterfly', 'Eagle', 'Fox', 'Owl', 'Tiger', 'Bear',
  'Wolf', 'Lion', 'Elephant', 'Turtle', 'Rabbit', 'Deer', 'Penguin', 'Swan',
  'Cat', 'Dog', 'Horse', 'Monkey', 'Koala', 'Otter', 'Falcon', 'Hawk',
  'Leopard', 'Lynx', 'Jaguar', 'Cheetah', 'Zebra', 'Giraffe'
];

const colors = [
  'Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Orange', 'Pink', 'Cyan',
  'Magenta', 'Lime', 'Teal', 'Indigo', 'Violet', 'Crimson', 'Azure',
  'Gold', 'Silver', 'Coral', 'Salmon', 'Turquoise'
];

function generatePseudonym() {
  const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
  const animal = animals[Math.floor(Math.random() * animals.length)];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const number = Math.floor(Math.random() * 100) + 1;
  
  // Create different patterns for variety
  const patterns = [
    `${adjective}${animal}${number}`,
    `${color}${animal}${number}`,
    `${adjective}${color}${animal}`,
    `${animal}${number}`
  ];
  
  const pattern = patterns[Math.floor(Math.random() * patterns.length)];
  return pattern;
}

module.exports = { generatePseudonym };