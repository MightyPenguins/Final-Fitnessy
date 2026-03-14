export type FitnessGoal = 'Weight Loss' | 'Strength' | 'Endurance' | 'Balance' | 'Mental Growth' | 'Polyglot' | 'Scholar';

export type Job = 'Freelancer' | 'Warrior' | 'Monk' | 'Thief' | 'Paladin' | 'Sage' | 'Dragoon' | 'Dark Knight';

export interface CustomGoal {
  id: string;
  name: string;
  category: 'Strength' | 'Speed' | 'Endurance' | 'Spirit';
  targetValue: number;
  currentValue: number;
  unit: string;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  condition: (char: Character, logs: ExerciseLog[]) => boolean;
}

export interface Character {
  name: string;
  avatar?: string;
  startingWeight: number;
  currentWeight: number;
  targetWeight: number;
  fitnessLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  goal: FitnessGoal;
  job: Job;
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  totalWorkouts: number;
  stats: {
    strength: number;
    speed: number;
    endurance: number;
    spirit: number;
  };
  statExp: {
    strength: number;
    speed: number;
    endurance: number;
    spirit: number;
  };
  customGoals: CustomGoal[];
  achievements: string[]; // IDs of earned achievements
}

export interface ExerciseLog {
  id: string;
  date: string;
  exercise: string;
  type: 'Strength' | 'Speed' | 'Endurance' | 'Spirit';
  weight?: number;
  reps?: number;
  sets?: number;
  duration?: number; // in minutes
  notes?: string;
  expGained: number;
}

export const INITIAL_CHARACTER: Character = {
  name: '',
  avatar: '👤',
  startingWeight: 0,
  currentWeight: 0,
  targetWeight: 0,
  fitnessLevel: 'Beginner',
  goal: 'Balance',
  job: 'Freelancer',
  level: 1,
  exp: 0,
  hp: 316,
  maxHp: 316,
  totalWorkouts: 0,
  stats: {
    strength: 10,
    speed: 10,
    endurance: 10,
    spirit: 10,
  },
  statExp: {
    strength: 0,
    speed: 0,
    endurance: 0,
    spirit: 0,
  },
  customGoals: [],
  achievements: [],
};

export const calculateExpForLevel = (level: number) => {
  return Math.floor(100 * Math.pow(1.5, level - 1));
};

export const calculateMaxHp = (level: number) => {
  return Math.floor(280 + (level * 35) + Math.pow(level, 1.87));
};

export const calculateExpGained = (log: Partial<ExerciseLog>) => {
  let base = 10;
  if (log.weight && log.reps && log.sets) {
    base += (log.weight * log.reps * log.sets) / 100;
  } else if (log.duration) {
    base += log.duration * 2;
  }
  return Math.floor(base);
};

export const STAT_SUGGESTIONS = {
  Strength: ['Bench Press', 'Squats', 'Deadlifts', 'Pushups', 'Pullups', 'Bicep Curls'],
  Speed: ['Sprints', 'High Knees', 'Jump Rope', 'Agility Drills', 'Box Jumps'],
  Endurance: ['Running', 'Cycling', 'Swimming', 'Rowing', 'Hiking', 'Stair Climber'],
  Spirit: [
    'Yoga', 'Meditation', 'Stretching', 'Reading (30m)', 
    'Language Practice', 'Coding', 'Writing', 'Deep Breathing'
  ],
};

export const getJobFromStats = (stats: Character['stats']): Job => {
  const { strength, speed, endurance, spirit } = stats;
  const max = Math.max(strength, speed, endurance, spirit);
  
  if (max < 15) return 'Freelancer';
  
  if (strength === max) {
    if (endurance > 20) return 'Paladin';
    return 'Warrior';
  }
  if (speed === max) {
    if (strength > 20) return 'Dragoon';
    return 'Thief';
  }
  if (spirit === max) {
    if (strength > 20) return 'Dark Knight';
    return 'Sage';
  }
  if (endurance === max) return 'Monk';
  
  return 'Freelancer';
};

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first_step',
    name: 'First Step',
    description: 'Complete your first workout.',
    icon: '👟',
    condition: (char) => char.totalWorkouts >= 1,
  },
  {
    id: 'veteran',
    name: 'SOLDIER Veteran',
    description: 'Complete 50 workouts.',
    icon: '🎖️',
    condition: (char) => char.totalWorkouts >= 50,
  },
  {
    id: 'level_10',
    name: 'Power Rising',
    description: 'Reach Level 10.',
    icon: '⚡',
    condition: (char) => char.level >= 10,
  },
  {
    id: 'weight_goal',
    name: 'Target Acquired',
    description: 'Reach your target weight.',
    icon: '🎯',
    condition: (char) => {
      if (char.startingWeight > char.targetWeight) {
        return char.currentWeight <= char.targetWeight;
      } else {
        return char.currentWeight >= char.targetWeight;
      }
    },
  },
  {
    id: 'strength_master',
    name: 'Titan',
    description: 'Reach 50 Strength.',
    icon: '💪',
    condition: (char) => char.stats.strength >= 50,
  },
  {
    id: 'spirit_master',
    name: 'Ancient Wisdom',
    description: 'Reach 50 Spirit.',
    icon: '🧘',
    condition: (char) => char.stats.spirit >= 50,
  }
];

export interface Encounter {
  id: string;
  name: string;
  type: 'Random' | 'Boss';
  level: number;
  hp: number;
  maxHp: number;
  rewardExp: number;
  image: string;
}

export const ENEMIES = [
  { name: 'Shinra Grunt', image: '👤', baseHp: 50 },
  { name: 'Guard Hound', image: '🐕', baseHp: 40 },
  { name: 'Sweeper', image: '🤖', baseHp: 120 },
  { name: 'Cactuar', image: '🌵', baseHp: 10 },
  { name: 'Tonberry', image: '🔪', baseHp: 200 },
];

export const BOSSES = [
  { name: 'Air Buster', image: '🚁', baseHp: 500 },
  { name: 'Reno', image: '👔', baseHp: 400 },
  { name: 'Sephiroth', image: '⚔️', baseHp: 999 },
];

export interface FitnessChallenge {
  type: 'Strength' | 'Speed' | 'Endurance' | 'Spirit';
  exercise: string;
  target: number;
  unit: string;
  sets?: number;
}
