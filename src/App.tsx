import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sword, Shield, Zap, Book, Plus, Trash2, User, Activity, Trophy, ChevronDown, ChevronUp, Target, Flame, HelpCircle, X } from 'lucide-react';
import { Character, ExerciseLog, INITIAL_CHARACTER, calculateExpForLevel, calculateExpGained, STAT_SUGGESTIONS, Encounter, ENEMIES, BOSSES, getJobFromStats, CustomGoal, ACHIEVEMENTS, FitnessChallenge, calculateMaxHp } from './types';

export default function App() {
  const [character, setCharacter] = useState<Character | null>(null);
  const [logs, setLogs] = useState<ExerciseLog[]>([]);
  const [showLogForm, setShowLogForm] = useState(false);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [showWeightForm, setShowWeightForm] = useState(false);
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isMateriaExpanded, setIsMateriaExpanded] = useState(true);
  const [expandedStat, setExpandedStat] = useState<string | null>(null);
  const [encounter, setEncounter] = useState<Encounter | null>(null);
  const [battleMessage, setBattleMessage] = useState('');
  const [newAchievements, setNewAchievements] = useState<string[]>([]);
  const [activeChallenge, setActiveChallenge] = useState<FitnessChallenge | null>(null);
  const [showAttackMenu, setShowAttackMenu] = useState(false);

  // Load data
  useEffect(() => {
    const savedChar = localStorage.getItem('ff7_fitness_char');
    const savedLogs = localStorage.getItem('ff7_fitness_logs');
    if (savedChar) {
      const parsed = JSON.parse(savedChar);
      // Migration for older saves
      if (!parsed.stats) {
        parsed.stats = { ...INITIAL_CHARACTER.stats };
      }
      if (!parsed.customGoals) {
        parsed.customGoals = [];
      }
      if (!parsed.job) {
        parsed.job = getJobFromStats(parsed.stats);
      }
      if (!parsed.goal) {
        parsed.goal = 'Balance';
      }
      if (parsed.weight !== undefined && parsed.startingWeight === undefined) {
        parsed.startingWeight = parsed.weight;
        parsed.currentWeight = parsed.weight;
        parsed.targetWeight = parsed.weight;
        delete parsed.weight;
      }
      if (!parsed.achievements) {
        parsed.achievements = [];
      }
      if (parsed.maxHp === undefined) {
        parsed.maxHp = calculateMaxHp(parsed.level || 1);
        parsed.hp = parsed.maxHp;
      }
      setCharacter(parsed);
    }
    if (savedLogs) setLogs(JSON.parse(savedLogs));
    setIsInitialized(true);
  }, []);

  // Save data
  useEffect(() => {
    if (isInitialized) {
      if (character) localStorage.setItem('ff7_fitness_char', JSON.stringify(character));
      localStorage.setItem('ff7_fitness_logs', JSON.stringify(logs));
    }
  }, [character, logs, isInitialized]);

  const triggerEncounter = (isBoss = false) => {
    if (!character) return;
    const pool = isBoss ? BOSSES : ENEMIES;
    const enemy = pool[Math.floor(Math.random() * pool.length)];
    const hp = Math.floor(enemy.baseHp * (1 + character.level * 0.2));
    
    setEncounter({
      id: crypto.randomUUID(),
      name: enemy.name,
      type: isBoss ? 'Boss' : 'Random',
      level: character.level,
      hp: hp,
      maxHp: hp,
      rewardExp: Math.floor(hp * 0.5),
      image: enemy.image,
    });
    setBattleMessage(`A wild ${enemy.name} appeared!`);
  };

  const handleAttack = (type: 'Strength' | 'Speed' | 'Endurance' | 'Spirit') => {
    if (!character) return;
    
    const exercises = STAT_SUGGESTIONS[type];
    const exercise = exercises[Math.floor(Math.random() * exercises.length)];
    
    const statValue = character.stats[type.toLowerCase() as keyof typeof character.stats];
    
    let challenge: FitnessChallenge;
    
    if (type === 'Strength') {
      challenge = {
        type,
        exercise,
        target: Math.floor(statValue * 1.2 + 5),
        unit: 'LBS',
        sets: 3
      };
    } else if (type === 'Speed') {
      challenge = {
        type,
        exercise,
        target: Math.floor(statValue / 4 + 5),
        unit: 'MIN',
      };
    } else if (type === 'Endurance') {
      challenge = {
        type,
        exercise,
        target: Math.floor(statValue / 3 + 10),
        unit: 'MIN',
      };
    } else {
      challenge = {
        type,
        exercise,
        target: Math.floor(statValue / 5 + 10),
        unit: 'MIN',
      };
    }
    
    setActiveChallenge(challenge);
    setBattleMessage(`INCOMING CHALLENGE: ${challenge.exercise.toUpperCase()}!`);
  };

  const checkAchievements = (char: Character, currentLogs: ExerciseLog[]) => {
    const earned = char.achievements || [];
    const newlyEarned: string[] = [];
    
    ACHIEVEMENTS.forEach(ach => {
      if (!earned.includes(ach.id) && ach.condition(char, currentLogs)) {
        newlyEarned.push(ach.id);
      }
    });

    if (newlyEarned.length > 0) {
      setNewAchievements(newlyEarned);
      return [...earned, ...newlyEarned];
    }
    return earned;
  };

  const handleAddLog = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!character) return;

    const formData = new FormData(e.currentTarget);
    const exercise = formData.get('exercise') as string;
    const type = formData.get('type') as ExerciseLog['type'];
    const weight = Number(formData.get('weight')) || undefined;
    const reps = Number(formData.get('reps')) || undefined;
    const sets = Number(formData.get('sets')) || undefined;
    const duration = Number(formData.get('duration')) || undefined;
    const notes = formData.get('notes') as string;

    const expGained = calculateExpGained({ weight, reps, sets, duration });
    
    const newLog: ExerciseLog = {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      exercise,
      type,
      weight,
      reps,
      sets,
      duration,
      notes,
      expGained,
    };

    setLogs([newLog, ...logs]);
    
    // Update character level/exp and stats
    let newExp = character.exp + expGained;
    let newLevel = character.level;
    let expNeeded = calculateExpForLevel(newLevel);
    const newStats = { ...character.stats };
    const newStatExp = { ...character.statExp };
    let newMaxHp = character.maxHp;
    let newHp = character.hp;

    // Add exp to the specific stat
    const statKey = type.toLowerCase() as keyof typeof newStatExp;
    newStatExp[statKey] += expGained;

    // Check for stat level up (100 exp per stat point)
    while (newStatExp[statKey] >= 100) {
      newStatExp[statKey] -= 100;
      newStats[statKey] += 1;
    }

    while (newExp >= expNeeded) {
      newExp -= expNeeded;
      newLevel++;
      expNeeded = calculateExpForLevel(newLevel);
      newStats.strength += 2;
      newStats.speed += 2;
      newStats.endurance += 2;
      newStats.spirit += 2;
      
      // HP increase on level up
      const oldMaxHp = newMaxHp;
      newMaxHp = calculateMaxHp(newLevel);
      newHp += (newMaxHp - oldMaxHp); // Heal by the amount gained
    }

    const updatedCharacter: Character = {
      ...character,
      exp: newExp,
      level: newLevel,
      hp: newHp,
      maxHp: newMaxHp,
      totalWorkouts: character.totalWorkouts + 1,
      stats: newStats,
      statExp: newStatExp,
      job: getJobFromStats(newStats),
    };

    // Apply goal bonus to EXP
    let bonusExp = expGained;
    if (character.goal === 'Weight Loss' && type === 'Endurance') bonusExp = Math.floor(expGained * 1.5);
    if (character.goal === 'Strength' && type === 'Strength') bonusExp = Math.floor(expGained * 1.5);
    if (character.goal === 'Endurance' && (type === 'Endurance' || type === 'Speed')) bonusExp = Math.floor(expGained * 1.25);
    if (character.goal === 'Balance') bonusExp = Math.floor(expGained * 1.1);
    if (character.goal === 'Mental Growth' && type === 'Spirit') bonusExp = Math.floor(expGained * 1.5);
    if (character.goal === 'Polyglot' && type === 'Spirit') bonusExp = Math.floor(expGained * 1.5);
    if (character.goal === 'Scholar' && type === 'Spirit') bonusExp = Math.floor(expGained * 1.5);
    
    // Re-calculate level with bonus if needed
    if (bonusExp > expGained) {
      let finalExp = updatedCharacter.exp + (bonusExp - expGained); // Add only the difference
      let finalLevel = updatedCharacter.level;
      let finalExpNeeded = calculateExpForLevel(finalLevel);
      const finalStats = { ...newStats };
      let finalMaxHp = newMaxHp;
      let finalHp = newHp;

      while (finalExp >= finalExpNeeded) {
        finalExp -= finalExpNeeded;
        finalLevel++;
        finalExpNeeded = calculateExpForLevel(finalLevel);
        finalStats.strength += 2;
        finalStats.speed += 2;
        finalStats.endurance += 2;
        finalStats.spirit += 2;

        const oldMaxHp = finalMaxHp;
        finalMaxHp = calculateMaxHp(finalLevel);
        finalHp += (finalMaxHp - oldMaxHp);
      }
      updatedCharacter.exp = finalExp;
      updatedCharacter.level = finalLevel;
      updatedCharacter.stats = finalStats;
      updatedCharacter.hp = finalHp;
      updatedCharacter.maxHp = finalMaxHp;
      updatedCharacter.job = getJobFromStats(finalStats);
    }

    // Update custom goals if linked
    const linkedGoalId = formData.get('linkedGoal') as string;
    if (linkedGoalId) {
      updatedCharacter.customGoals = updatedCharacter.customGoals.map(g => {
        if (g.id === linkedGoalId) {
          const progress = weight || duration || reps || 1;
          return { ...g, currentValue: g.currentValue + progress };
        }
        return g;
      });
    }

    updatedCharacter.achievements = checkAchievements(updatedCharacter, logs);
    setCharacter(updatedCharacter);
    setShowLogForm(false);

    // If in battle, deal damage based on workout intensity
    if (encounter) {
      // Damage is based on relevant stat + workout intensity (expGained)
      const statValue = type === 'Strength' ? character.stats.strength :
                        type === 'Speed' ? character.stats.speed :
                        type === 'Endurance' ? character.stats.endurance :
                        character.stats.spirit;
      
      let damageMultiplier = 1.5;
      let isChallengeMet = false;

      if (activeChallenge && type === activeChallenge.type) {
        const actualValue = weight || duration || reps || 0;
        if (actualValue >= activeChallenge.target) {
          damageMultiplier = 3.0; // Double damage for completing challenge
          isChallengeMet = true;
        }
      }

      const damage = Math.floor((statValue * 2) + (expGained * damageMultiplier));
      const enemyNewHp = Math.max(0, encounter.hp - damage);
      
      if (isChallengeMet) {
        setBattleMessage(`LIMIT BREAK! Challenge completed! Dealt ${damage} damage!`);
      } else {
        setBattleMessage(`CRITICAL HIT! Your ${exercise} dealt ${damage} damage!`);
      }

      setActiveChallenge(null);

      if (enemyNewHp === 0) {
        setTimeout(() => {
          setBattleMessage(`${encounter.name} defeated! Gained ${encounter.rewardExp} bonus EXP!`);
          setTimeout(() => {
            // Grant battle rewards
            let finalExp = updatedCharacter.exp + encounter.rewardExp;
            let finalLevel = updatedCharacter.level;
            let finalExpNeeded = calculateExpForLevel(finalLevel);
            const finalStats = { ...updatedCharacter.stats };
            let finalMaxHp = updatedCharacter.maxHp;
            let finalHp = updatedCharacter.hp;

            while (finalExp >= finalExpNeeded) {
              finalExp -= finalExpNeeded;
              finalLevel++;
              finalExpNeeded = calculateExpForLevel(finalLevel);
              finalStats.strength += 2;
              finalStats.speed += 2;
              finalStats.endurance += 2;
              finalStats.spirit += 2;

              const oldMaxHp = finalMaxHp;
              finalMaxHp = calculateMaxHp(finalLevel);
              finalHp += (finalMaxHp - oldMaxHp);
            }

            setCharacter({
              ...updatedCharacter,
              exp: finalExp,
              level: finalLevel,
              stats: finalStats,
              hp: finalHp,
              maxHp: finalMaxHp,
              achievements: checkAchievements({ ...updatedCharacter, exp: finalExp, level: finalLevel, stats: finalStats, hp: finalHp, maxHp: finalMaxHp }, logs)
            });
            setEncounter(null);
          }, 1500);
        }, 800);
      } else {
        setEncounter({ ...encounter, hp: enemyNewHp });
        
        // Enemy attacks back!
        setTimeout(() => {
          const enemyDamage = Math.floor(encounter.level * 10 + Math.random() * 20);
          setBattleMessage(`${encounter.name} attacks! Dealt ${enemyDamage} damage!`);
          
          setCharacter(prev => {
            if (!prev) return prev;
            const newCharHp = Math.max(0, prev.hp - enemyDamage);
            if (newCharHp === 0) {
              setBattleMessage("MISSION FAILED... Retreating to Sector 7.");
              setTimeout(() => setEncounter(null), 2000);
            }
            return { ...prev, hp: newCharHp };
          });
        }, 1500);
      }
    } else {
      // Chance for random encounter after workout if not already in one
      if (Math.random() > 0.7) {
        setTimeout(() => triggerEncounter(), 1000);
      }
    }
  };

  const handleCreateCharacter = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const weight = Number(formData.get('weight'));
    const targetWeight = Number(formData.get('targetWeight'));
    const initialMaxHp = calculateMaxHp(1);
    const newChar: Character = {
      ...INITIAL_CHARACTER,
      name: formData.get('name') as string,
      startingWeight: weight,
      currentWeight: weight,
      targetWeight: targetWeight,
      fitnessLevel: formData.get('fitnessLevel') as any,
      goal: formData.get('goal') as any,
      hp: initialMaxHp,
      maxHp: initialMaxHp,
    };
    setCharacter(newChar);
  };

  const handleUpdateWeight = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!character) return;
    const formData = new FormData(e.currentTarget);
    const newWeight = Number(formData.get('currentWeight'));
    const targetWeight = Number(formData.get('targetWeight'));
    const updated = { ...character, currentWeight: newWeight, targetWeight };
    updated.achievements = checkAchievements(updated, logs);
    setCharacter(updated);
    setShowWeightForm(false);
  };

  const handleUpdateProfile = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!character) return;
    const formData = new FormData(e.currentTarget);
    const name = formData.get('name') as string;
    const avatar = formData.get('avatar') as string;
    
    setCharacter({ ...character, name, avatar });
    setShowProfileForm(false);
  };

  const handleAddCustomGoal = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!character) return;
    const formData = new FormData(e.currentTarget);
    const newGoal: CustomGoal = {
      id: crypto.randomUUID(),
      name: formData.get('name') as string,
      category: formData.get('category') as any,
      targetValue: Number(formData.get('targetValue')),
      currentValue: 0,
      unit: formData.get('unit') as string,
    };
    setCharacter({
      ...character,
      customGoals: [...character.customGoals, newGoal],
    });
    setShowGoalForm(false);
  };

  const deleteCustomGoal = (id: string) => {
    if (!character) return;
    setCharacter({
      ...character,
      customGoals: character.customGoals.filter(g => g.id !== id),
    });
  };

  const deleteLog = (id: string) => {
    setLogs(logs.filter(l => l.id !== id));
  };

  if (!isInitialized) return null;

  if (!character) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="ff7-window w-full max-w-md p-8"
        >
          <h1 className="text-3xl font-pixel mb-6 ff7-text-shadow text-center italic">NEW GAME</h1>
          <form onSubmit={handleCreateCharacter} className="space-y-6">
            <div>
              <label className="ff7-stat-label block mb-2">NAME</label>
              <input 
                name="name" 
                required 
                className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                placeholder="Cloud Strife"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="ff7-stat-label block mb-2">STARTING WEIGHT (LBS)</label>
                <input 
                  name="weight" 
                  type="number" 
                  required 
                  className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                  placeholder="165"
                />
              </div>
              <div>
                <label className="ff7-stat-label block mb-2">TARGET WEIGHT (LBS)</label>
                <input 
                  name="targetWeight" 
                  type="number" 
                  required 
                  className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                  placeholder="155"
                />
              </div>
            </div>
            <div>
              <label className="ff7-stat-label block mb-2">FITNESS LEVEL</label>
              <select 
                name="fitnessLevel" 
                className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none focus:ring-1 focus:ring-cyan-400"
              >
                <option value="Beginner">BEGINNER</option>
                <option value="Intermediate">INTERMEDIATE</option>
                <option value="Advanced">ADVANCED</option>
              </select>
            </div>
            <div>
              <label className="ff7-stat-label block mb-2">PRIMARY GOAL</label>
              <select 
                name="goal" 
                className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none focus:ring-1 focus:ring-cyan-400"
              >
                <option value="Weight Loss">WEIGHT LOSS (Endurance Bonus)</option>
                <option value="Strength">STRENGTH (Strength Bonus)</option>
                <option value="Endurance">ENDURANCE (Speed/Endurance Bonus)</option>
                <option value="Balance">BALANCE (All-around Bonus)</option>
                <option value="Mental Growth">MENTAL GROWTH (Spirit Bonus)</option>
                <option value="Polyglot">POLYGLOT (Spirit Bonus)</option>
                <option value="Scholar">SCHOLAR (Spirit Bonus)</option>
              </select>
            </div>
            <button type="submit" className="ff7-window w-full py-3 ff7-button justify-center font-bold hover:scale-105 transition-transform">
              CREATE CHARACTER
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  const expNeeded = calculateExpForLevel(character.level);
  const expProgress = (character.exp / expNeeded) * 100;

  const isBossAvailable = character.level % 5 === 0;
  const levelsUntilBoss = 5 - (character.level % 5);
  
  const getBossIntel = () => {
    if (isBossAvailable) return "BOSS FIGHT AVAILABLE. ENLIST NOW.";
    const nextBoss = BOSSES[Math.floor((character.level / 5) % BOSSES.length)];
    switch (levelsUntilBoss) {
      case 4: return "SCANNING FOR HIGH-LEVEL THREATS...";
      case 3: return "ENERGY SIGNATURE DETECTED IN SECTOR 7...";
      case 2: return `TARGET IDENTIFIED: ${nextBoss.name.toUpperCase()}...`;
      case 1: return "BOSS APPROACHING. PREPARE FOR BATTLE!";
      default: return "INTEL UNAVAILABLE.";
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8 space-y-6">
      <header className="flex justify-between items-end mb-8">
        <div>
          <h1 className="text-4xl font-pixel text-white ff7-text-shadow mb-2 tracking-tighter">FINAL FITNESSY</h1>
          <p className="text-cyan-400 font-bold italic">SOLDIER TRAINING SYSTEM v7.0</p>
        </div>
        <button 
          onClick={() => setShowHelp(true)}
          className="ff7-window p-2 hover:bg-white/10 transition-colors"
          title="Help"
        >
          <HelpCircle className="w-6 h-6" />
        </button>
      </header>

      {/* Battle Screen Overlay */}
      <AnimatePresence>
        {encounter && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center p-4"
          >
            <div className="w-full max-w-4xl h-full flex flex-col gap-8">
              {/* Enemy Side */}
              <div className="flex-1 flex flex-col items-center justify-center relative">
                <motion.div 
                  key={encounter.hp}
                  animate={{ x: [0, -10, 10, 0] }}
                  transition={{ duration: 0.2 }}
                  className="text-[120px] mb-4"
                >
                  {encounter.image}
                </motion.div>
                <div className="w-64 space-y-2">
                  <div className="flex justify-between text-xs ff7-stat-label">
                    <span>{encounter.name}</span>
                    <span>LV {encounter.level}</span>
                  </div>
                  <div className="ff7-progress-bar h-4">
                    <motion.div 
                      className="h-full bg-gradient-to-r from-red-600 to-orange-400"
                      initial={{ width: "100%" }}
                      animate={{ width: `${(encounter.hp / encounter.maxHp) * 100}%` }}
                    />
                  </div>
                  <div className="text-right text-xs">HP {encounter.hp} / {encounter.maxHp}</div>
                </div>
              </div>

              {/* Battle Log */}
              <div className="ff7-window p-4 h-24 flex items-center justify-center text-xl italic ff7-text-shadow">
                {battleMessage}
              </div>

              {/* Player Controls */}
              <div className="ff7-window p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <h4 className="ff7-stat-label font-pixel">{character.name}</h4>
                    <div className="flex justify-between text-sm">
                      <span>HP</span>
                      <span className="text-cyan-400 font-bold">{character.hp} / {character.maxHp}</span>
                    </div>
                    <div className="ff7-progress-bar h-2">
                      <motion.div 
                        className="ff7-progress-fill h-full" 
                        initial={{ width: "100%" }}
                        animate={{ width: `${(character.hp / character.maxHp) * 100}%` }}
                      />
                    </div>
                  </div>

                  {activeChallenge && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-3 border border-cyan-400/30 bg-cyan-400/5 rounded"
                    >
                      <div className="text-[10px] text-cyan-400 font-bold uppercase tracking-widest mb-1">Active Challenge</div>
                      <div className="text-lg font-bold">{activeChallenge.exercise.toUpperCase()}</div>
                      <div className="text-sm text-white/70">
                        {activeChallenge.sets ? `${activeChallenge.sets} SETS OF ` : ''}
                        {activeChallenge.target} {activeChallenge.unit}
                      </div>
                    </motion.div>
                  )}
                </div>

                <div className="flex flex-col gap-3 justify-center">
                  {!activeChallenge ? (
                    !showAttackMenu ? (
                      <>
                        <button 
                          onClick={() => setShowAttackMenu(true)}
                          disabled={encounter.hp === 0}
                          className="ff7-button border border-white/20 justify-center py-4 text-xl disabled:opacity-50"
                        >
                          <Sword className="w-5 h-5" /> ATTACK
                        </button>
                        <button 
                          onClick={() => {
                            setEncounter(null);
                            setActiveChallenge(null);
                            setShowAttackMenu(false);
                          }}
                          disabled={encounter.hp === 0}
                          className="ff7-button border border-white/20 justify-center text-red-400 disabled:opacity-50"
                        >
                          <Trash2 className="w-4 h-4" /> FLEE
                        </button>
                      </>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button 
                          onClick={() => {
                            handleAttack('Strength');
                            setShowAttackMenu(false);
                          }}
                          className="ff7-button border border-white/20 justify-center text-xs py-3"
                        >
                          STRENGTH
                        </button>
                        <button 
                          onClick={() => {
                            handleAttack('Speed');
                            setShowAttackMenu(false);
                          }}
                          className="ff7-button border border-white/20 justify-center text-xs py-3"
                        >
                          SPEED
                        </button>
                        <button 
                          onClick={() => {
                            handleAttack('Endurance');
                            setShowAttackMenu(false);
                          }}
                          className="ff7-button border border-white/20 justify-center text-xs py-3"
                        >
                          ENDURANCE
                        </button>
                        <button 
                          onClick={() => {
                            handleAttack('Spirit');
                            setShowAttackMenu(false);
                          }}
                          className="ff7-button border border-white/20 justify-center text-xs py-3"
                        >
                          SPIRIT
                        </button>
                        <button 
                          onClick={() => setShowAttackMenu(false)}
                          className="ff7-button border border-white/20 justify-center text-[10px] py-2 col-span-2 opacity-50"
                        >
                          BACK
                        </button>
                      </div>
                    )
                  ) : (
                    <>
                      <button 
                        onClick={() => {
                          setShowLogForm(true);
                        }}
                        className="ff7-button border border-cyan-400/50 justify-center py-4 text-xl bg-cyan-400/10"
                      >
                        <Plus className="w-5 h-5" /> COMPLETE CHALLENGE
                      </button>
                      <button 
                        onClick={() => {
                          setActiveChallenge(null);
                          setShowAttackMenu(false);
                        }}
                        className="ff7-button border border-white/20 justify-center text-xs py-2 opacity-50"
                      >
                        CANCEL CHALLENGE
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header / Character Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <motion.div 
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          className="ff7-window p-6 col-span-1 md:col-span-2 flex items-center gap-6 relative group"
        >
          <div className="w-24 h-24 bg-gray-900 border-2 border-[#e7e7e7] rounded-sm flex items-center justify-center overflow-hidden relative">
            <span className="text-5xl">{character.avatar || '👤'}</span>
            <div className="absolute inset-0 bg-cyan-400/10 animate-pulse" />
          </div>
          <div className="flex-1 space-y-2">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-pixel ff7-text-shadow italic uppercase">{character.name}</h2>
                  <button 
                    onClick={() => setShowProfileForm(true)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:text-cyan-400"
                    title="Edit Profile"
                  >
                    <User className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex gap-3 items-center">
                  <div className="text-[10px] text-cyan-400 tracking-widest uppercase font-bold px-2 border border-cyan-400/30">
                    JOB: {character.job}
                  </div>
                  <div className="text-[10px] text-white/50 tracking-widest uppercase font-bold">
                    GOAL: {character.goal}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <span className="ff7-stat-label">LV</span>
                <span className="text-2xl ml-2">{character.level}</span>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="ff7-stat-label">EXP</span>
                <span>{character.exp} / {expNeeded}</span>
              </div>
              <div className="ff7-progress-bar">
                <motion.div 
                  className="ff7-progress-fill"
                  initial={{ width: 0 }}
                  animate={{ width: `${expProgress}%` }}
                />
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div 
          initial={{ x: 20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          className="ff7-window p-6 space-y-4"
        >
          <div className="grid grid-cols-2 gap-x-8 gap-y-4">
            <div className="flex flex-col gap-1">
              <div className="flex justify-between items-end">
                <span className="ff7-stat-label">STRENGTH</span>
                <span className="text-xl">{character.stats.strength}</span>
              </div>
              <div className="ff7-progress-bar h-1 bg-white/5">
                <motion.div 
                  className="ff7-progress-fill h-full bg-cyan-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${character.statExp?.strength || 0}%` }}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex justify-between items-end">
                <span className="ff7-stat-label">SPEED</span>
                <span className="text-xl">{character.stats.speed}</span>
              </div>
              <div className="ff7-progress-bar h-1 bg-white/5">
                <motion.div 
                  className="ff7-progress-fill h-full bg-cyan-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${character.statExp?.speed || 0}%` }}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex justify-between items-end">
                <span className="ff7-stat-label">ENDURANCE</span>
                <span className="text-xl">{character.stats.endurance}</span>
              </div>
              <div className="ff7-progress-bar h-1 bg-white/5">
                <motion.div 
                  className="ff7-progress-fill h-full bg-cyan-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${character.statExp?.endurance || 0}%` }}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex justify-between items-end">
                <span className="ff7-stat-label">SPIRIT</span>
                <span className="text-xl">{character.stats.spirit}</span>
              </div>
              <div className="ff7-progress-bar h-1 bg-white/5">
                <motion.div 
                  className="ff7-progress-fill h-full bg-cyan-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${character.statExp?.spirit || 0}%` }}
                />
              </div>
            </div>
          </div>
          <div className="border-t border-white/10 pt-4 space-y-2">
            <div className="flex justify-between items-center group cursor-pointer" onClick={() => setShowWeightForm(true)}>
              <span className="ff7-stat-label">WEIGHT</span>
              <div className="text-right">
                <div className="text-lg">{character.currentWeight} lbs</div>
                <div className="text-[10px] opacity-50">Target: {character.targetWeight}</div>
              </div>
            </div>
            <div className="ff7-progress-bar h-1">
              <div 
                className="ff7-progress-fill h-full bg-cyan-400" 
                style={{ 
                  width: `${Math.min(100, Math.max(0, 
                    character.startingWeight === character.targetWeight ? 100 :
                    (Math.abs(character.startingWeight - character.currentWeight) / Math.abs(character.startingWeight - character.targetWeight)) * 100
                  ))}%` 
                }} 
              />
            </div>
            <div className="flex justify-between items-center">
              <span className="ff7-stat-label">RANK</span>
              <span className="text-lg text-cyan-400 italic">{character.fitnessLevel}</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Menu Sidebar */}
        <div className="lg:col-span-1 space-y-4">
          <div className="ff7-window p-2 flex flex-col">
            <button onClick={() => setShowLogForm(true)} className="ff7-button">
              <Plus className="w-4 h-4" /> LOG ACTIVITY
            </button>
            <button onClick={() => setShowGoalForm(true)} className="ff7-button">
              <Target className="w-4 h-4" /> ADD CUSTOM GOAL
            </button>
            <button onClick={() => setShowWeightForm(true)} className="ff7-button">
              <Activity className="w-4 h-4" /> UPDATE WEIGHT
            </button>
            <button onClick={() => triggerEncounter()} className="ff7-button">
              <Sword className="w-4 h-4" /> RANDOM ENCOUNTER
            </button>
            <div className="relative group">
              <button 
                onClick={() => isBossAvailable && triggerEncounter(true)} 
                disabled={!isBossAvailable}
                className={`ff7-button w-full ${isBossAvailable ? 'text-orange-400' : 'opacity-50 cursor-not-allowed'}`}
              >
                <Flame className="w-4 h-4" /> BOSS FIGHT
              </button>
              {!isBossAvailable && (
                <div className="absolute left-full ml-2 top-0 w-48 p-2 bg-black border border-orange-500/50 text-[10px] text-orange-400 z-50 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity">
                  <div className="font-bold mb-1">BOSS INTEL:</div>
                  {getBossIntel()}
                  <div className="mt-1 opacity-50">LEVEL {character.level + levelsUntilBoss} REQUIRED</div>
                </div>
              )}
            </div>
          </div>

          {/* Achievements (Materia) */}
          <div id="materia-section" className="ff7-window p-4 space-y-4">
            <button 
              onClick={() => setIsMateriaExpanded(!isMateriaExpanded)}
              className="w-full flex items-center justify-between font-pixel ff7-stat-label"
            >
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-cyan-400" /> MATERIA
              </div>
              {isMateriaExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            
            <AnimatePresence>
              {isMateriaExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  {(character.achievements || []).length > 0 ? (
                    <div className="grid grid-cols-4 gap-2 pt-2">
                      {character.achievements.map(achId => {
                        const ach = ACHIEVEMENTS.find(a => a.id === achId);
                        if (!ach) return null;
                        return (
                          <div key={achId} className="aspect-square ff7-window flex items-center justify-center text-xl group relative cursor-help">
                            {ach.icon}
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-32 p-2 bg-black border border-white/20 text-[10px] opacity-0 group-hover:opacity-100 pointer-events-none z-50 transition-opacity">
                              <div className="font-bold text-cyan-400 uppercase mb-1">{ach.name}</div>
                              <div className="opacity-70">{ach.description}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-[10px] opacity-30 italic text-center py-4">
                      No Materia equipped. Complete training milestones to earn Materia.
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {(character.customGoals || []).length > 0 && (
            <div className="ff7-window p-4 space-y-4">
              <h4 className="ff7-stat-label flex items-center gap-2 font-pixel">
                <Trophy className="w-4 h-4" /> CUSTOM GOALS
              </h4>
              {(character.customGoals || []).map(goal => (
                <div key={goal.id} className="space-y-1 group">
                  <div className="flex justify-between text-xs">
                    <span className="font-bold">{goal.name}</span>
                    <button onClick={() => deleteCustomGoal(goal.id)} className="opacity-0 group-hover:opacity-100 text-red-400">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="ff7-progress-bar h-2">
                    <div 
                      className="ff7-progress-fill h-full" 
                      style={{ width: `${Math.min(100, (goal.currentValue / goal.targetValue) * 100)}%` }} 
                    />
                  </div>
                  <div className="text-[10px] opacity-50 text-right">
                    {goal.currentValue} / {goal.targetValue} {goal.unit}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="ff7-window p-4 space-y-2">
            <h4 className="ff7-stat-label mb-4 flex items-center gap-2 font-pixel">
              <Target className="w-4 h-4" /> TRAINING INTEL
            </h4>
            {Object.entries(STAT_SUGGESTIONS).map(([stat, exercises]) => (
              <div key={stat} className="border-b border-white/5 last:border-0">
                <button 
                  onClick={() => setExpandedStat(expandedStat === stat ? null : stat)}
                  className="w-full py-2 flex justify-between items-center text-sm font-bold hover:text-cyan-400 transition-colors"
                >
                  {stat.toUpperCase()}
                  {expandedStat === stat ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                <AnimatePresence>
                  {expandedStat === stat && (
                    <motion.div 
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <ul className="pb-2 space-y-1">
                        {exercises.map(ex => (
                          <li key={ex} className="text-xs opacity-70 pl-4 flex items-center gap-2">
                            <span className="w-1 h-1 bg-cyan-400 rounded-full" /> {ex}
                          </li>
                        ))}
                      </ul>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>

        {/* Journal / Logs */}
        <div className="lg:col-span-3 space-y-6">
          <div className="ff7-window p-6 min-h-[400px]">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-pixel ff7-text-shadow flex items-center gap-2">
                <Book className="w-5 h-5 text-cyan-400" /> TRAINING JOURNAL
              </h3>
            </div>

            <div className="space-y-4">
              {logs.length === 0 ? (
                <div className="text-center py-20 opacity-50 italic">
                  No logs found. Start your training, SOLDIER.
                </div>
              ) : (
                logs.map((log) => (
                  <motion.div 
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={log.id} 
                    className="border-b border-white/10 pb-4 flex justify-between items-center group"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                        <span className="text-lg font-bold">{log.exercise}</span>
                        <span className="text-[10px] px-1 border border-cyan-400/50 text-cyan-400 uppercase">{log.type || 'Training'}</span>
                        <span className="text-xs text-cyan-400">+{log.expGained} EXP</span>
                      </div>
                      <div className="text-sm opacity-70 flex flex-wrap gap-x-4 gap-y-1">
                        <span className="text-white font-bold">{log.exercise}</span>
                        {log.duration && <span>{log.duration} MIN</span>}
                        {log.reps && log.sets && <span>{log.sets}X{log.reps} REPS</span>}
                        {log.weight && <span>{log.weight} LBS</span>}
                        <span>{new Date(log.date).toLocaleDateString()}</span>
                      </div>
                      {log.notes && (
                        <div className="text-xs italic opacity-50 mt-1 border-l-2 border-cyan-400/20 pl-2">
                          "{log.notes}"
                        </div>
                      )}
                    </div>
                    <button 
                      onClick={() => deleteLog(log.id)}
                      className="opacity-0 group-hover:opacity-100 p-2 hover:text-red-400 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </motion.div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Help Modal */}
      <AnimatePresence>
        {showHelp && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="ff7-window w-full max-w-2xl p-8 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-2xl font-pixel ff7-text-shadow italic">SYSTEM MANUAL</h2>
                <button onClick={() => setShowHelp(false)} className="hover:text-red-400">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-8">
                <section>
                  <h3 className="ff7-stat-label text-lg mb-2 font-pixel">OVERVIEW</h3>
                  <p className="opacity-80 leading-relaxed">
                    Welcome to FINAL FITNESSY, the ultimate fitness tracking interface inspired by the Shinra Electric Power Company's elite forces. Track your workouts to gain EXP, level up your stats, and complete custom goals.
                  </p>
                </section>

                <div className="grid md:grid-cols-2 gap-8">
                  <section>
                    <h3 className="ff7-stat-label text-lg mb-2 font-pixel">STATS & EXP</h3>
                    <ul className="space-y-2 text-sm opacity-80">
                      <li><strong className="text-white">STRENGTH:</strong> Gained from weightlifting and resistance training.</li>
                      <li><strong className="text-white">SPEED:</strong> Gained from cardio, sprints, and agility drills.</li>
                      <li><strong className="text-white">ENDURANCE:</strong> Gained from long-duration activities and high-rep sets.</li>
                      <li><strong className="text-white">SPIRIT:</strong> Gained from consistency, mental focus, and meditation.</li>
                    </ul>
                  </section>

                  <section>
                    <h3 className="ff7-stat-label text-lg mb-2 font-pixel">BATTLE SYSTEM</h3>
                    <p className="text-sm opacity-80 mb-4">
                      Searching for enemies triggers random encounters. Your damage is calculated based on your current stats and the intensity of the workout you log during the battle. Defeat enemies for bonus EXP!
                    </p>
                    <div className="ff7-window p-3 bg-red-900/20 border-red-900/50">
                      <h4 className="text-xs font-pixel text-red-400 mb-1 flex items-center gap-2">
                        <Flame className="w-3 h-3" /> BOSS FIGHTS
                      </h4>
                      <p className="text-[11px] opacity-80">
                        Boss Fights are high-intensity encounters with legendary foes like Reno or Sephiroth. They have massive HP pools and require multiple high-effort logs to defeat. Victory grants massive EXP rewards!
                      </p>
                    </div>
                  </section>
                </div>

                <section>
                  <h3 className="ff7-stat-label text-lg mb-2 font-pixel">WEIGHT TRACKING</h3>
                  <p className="text-sm opacity-80">
                    Your <strong className="text-white">Starting Weight</strong> is recorded when you first enlist. Update your <strong className="text-white">Current Weight</strong> regularly to track your progress toward your <strong className="text-white">Target Weight</strong>.
                  </p>
                </section>

                <section>
                  <h3 className="ff7-stat-label text-lg mb-2 font-pixel">CUSTOM GOALS</h3>
                  <p className="text-sm opacity-80">
                    Create specific objectives (e.g., "Run 50 Miles"). When logging a workout, you can link it to a goal to automatically update its progress bar.
                  </p>
                </section>

                <section>
                  <h3 className="ff7-stat-label text-lg mb-2 font-pixel">MATERIA</h3>
                  <p className="text-sm opacity-80">
                    <strong className="text-white">Materia</strong> represents your achievements. As you reach specific milestones in your training, you will unlock new Materia that appears in your sidebar.
                  </p>
                </section>

                <section className="p-4 border border-red-500/30 bg-red-500/5">
                  <h3 className="ff7-stat-label text-lg mb-2 font-pixel text-red-400">DANGER ZONE</h3>
                  <p className="text-xs opacity-70 mb-4">
                    Resetting your data will permanently erase all character progress, training logs, and custom goals. This action cannot be undone.
                  </p>
                  <button 
                    onClick={() => {
                      if(confirm("ARE YOU ABSOLUTELY SURE? All your hard-earned progress will be lost forever.")) {
                        localStorage.clear();
                        window.location.reload();
                      }
                    }} 
                    className="ff7-button text-red-400 border-red-400/50 hover:bg-red-400/10"
                  >
                    <Trash2 className="w-4 h-4" /> RESET ALL DATA
                  </button>
                </section>

                <div className="pt-4 border-t border-white/10 text-center">
                  <button 
                    onClick={() => setShowHelp(false)}
                    className="ff7-window px-8 py-3 ff7-button justify-center font-bold"
                  >
                    UNDERSTOOD
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Log Form Modal */}
      <AnimatePresence>
        {showLogForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="ff7-window w-full max-w-lg p-8"
            >
              <h2 className="text-2xl font-pixel mb-6 ff7-text-shadow italic">
                {encounter ? `BATTLE COMMAND: ATTACK ${encounter.name}` : 'LOG TRAINING'}
              </h2>
              <form onSubmit={handleAddLog} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="ff7-stat-label block mb-1">EXERCISE NAME</label>
                    <input 
                      name="exercise" 
                      required 
                      defaultValue={activeChallenge?.exercise || ""}
                      className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none" 
                      placeholder="Bench Press" 
                    />
                  </div>
                  <div>
                    <label className="ff7-stat-label block mb-1">ACTIVITY TYPE</label>
                    <select 
                      name="type" 
                      defaultValue={activeChallenge?.type || "Strength"}
                      className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none"
                    >
                      <option value="Strength">STRENGTH (Physical)</option>
                      <option value="Speed">SPEED (Physical)</option>
                      <option value="Endurance">ENDURANCE (Physical)</option>
                      <option value="Spirit">SPIRIT (Mental/Growth)</option>
                    </select>
                  </div>
                </div>
                {(character.customGoals || []).length > 0 && (
                  <div>
                    <label className="ff7-stat-label block mb-1">LINK TO GOAL</label>
                    <select name="linkedGoal" className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none">
                      <option value="">NONE</option>
                      {(character.customGoals || []).map(g => (
                        <option key={g.id} value={g.id}>{g.name}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="ff7-stat-label block mb-1">WEIGHT (LBS)</label>
                    <input 
                      name="weight" 
                      type="number" 
                      defaultValue={activeChallenge?.unit === 'LBS' ? activeChallenge.target : ""}
                      className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none" 
                    />
                  </div>
                  <div>
                    <label className="ff7-stat-label block mb-1">SETS</label>
                    <input 
                      name="sets" 
                      type="number" 
                      defaultValue={activeChallenge?.sets || ""}
                      className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none" 
                    />
                  </div>
                  <div>
                    <label className="ff7-stat-label block mb-1">REPS</label>
                    <input name="reps" type="number" className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none" />
                  </div>
                </div>
                <div>
                  <label className="ff7-stat-label block mb-1">DURATION (MINUTES)</label>
                  <input 
                    name="duration" 
                    type="number" 
                    defaultValue={activeChallenge?.unit === 'MIN' ? activeChallenge.target : ""}
                    className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none" 
                  />
                </div>
                <div>
                  <label className="ff7-stat-label block mb-1">NOTES / BATTLE CRY</label>
                  <textarea name="notes" rows={2} className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none resize-none" placeholder="Felt like a SOLDIER today..." />
                </div>
                <div className="flex gap-4 pt-4">
                  <button type="submit" className="ff7-window flex-1 py-3 ff7-button justify-center font-bold">
                    {encounter ? 'ATTACK!' : 'CONFIRM'}
                  </button>
                  <button type="button" onClick={() => setShowLogForm(false)} className="ff7-window flex-1 py-3 ff7-button justify-center font-bold text-red-400">
                    CANCEL
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Profile Edit Modal */}
      <AnimatePresence>
        {showProfileForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="ff7-window w-full max-w-md p-8"
            >
              <h2 className="text-2xl font-pixel mb-6 ff7-text-shadow italic uppercase">EDIT PROFILE</h2>
              <form onSubmit={handleUpdateProfile} className="space-y-6">
                <div>
                  <label className="ff7-stat-label block mb-2">SOLDIER NAME</label>
                  <input 
                    name="name" 
                    defaultValue={character.name}
                    required 
                    className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none uppercase font-pixel" 
                  />
                </div>
                <div>
                  <label className="ff7-stat-label block mb-2">SELECT AVATAR</label>
                  <div className="grid grid-cols-6 gap-2">
                    {['👤', '⚔️', '🛡️', '🔥', '❄️', '⚡', '🌟', '🐺', '🦅', '🐉', '🤖', '👑', '💎', '💊', '🔋', '📡', '🛸', '🌋'].map(emoji => (
                      <label key={emoji} className="cursor-pointer">
                        <input 
                          type="radio" 
                          name="avatar" 
                          value={emoji} 
                          defaultChecked={character.avatar === emoji}
                          className="hidden peer" 
                        />
                        <div className="aspect-square flex items-center justify-center text-2xl border border-white/10 peer-checked:border-cyan-400 peer-checked:bg-cyan-400/20 hover:bg-white/5 transition-colors">
                          {emoji}
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="flex gap-4 pt-4">
                  <button type="submit" className="ff7-window flex-1 py-3 ff7-button justify-center font-bold">
                    SAVE CHANGES
                  </button>
                  <button type="button" onClick={() => setShowProfileForm(false)} className="ff7-window flex-1 py-3 ff7-button justify-center font-bold text-red-400">
                    CANCEL
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Weight Update Modal */}
      <AnimatePresence>
        {showWeightForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="ff7-window w-full max-w-sm p-8"
            >
              <h2 className="text-2xl font-pixel mb-6 ff7-text-shadow italic uppercase text-center">Update Weight</h2>
              <form onSubmit={handleUpdateWeight} className="space-y-6">
                <div>
                  <label className="ff7-stat-label block mb-2">CURRENT WEIGHT (LBS)</label>
                  <input 
                    name="currentWeight" 
                    type="number" 
                    required 
                    defaultValue={character.currentWeight}
                    className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                  />
                </div>
                <div>
                  <label className="ff7-stat-label block mb-2">TARGET WEIGHT (LBS)</label>
                  <input 
                    name="targetWeight" 
                    type="number" 
                    required 
                    defaultValue={character.targetWeight}
                    className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                  />
                </div>
                <div className="flex gap-4">
                  <button type="submit" className="ff7-window flex-1 py-3 ff7-button justify-center font-bold">
                    UPDATE
                  </button>
                  <button type="button" onClick={() => setShowWeightForm(false)} className="ff7-window flex-1 py-3 ff7-button justify-center font-bold text-red-400">
                    CANCEL
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Achievement Notification */}
      <AnimatePresence>
        {newAchievements.length > 0 && (
          <motion.div 
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[200] ff7-window p-6 min-w-[300px] text-center"
            onClick={() => setNewAchievements([])}
          >
            <div className="text-cyan-400 text-xs font-bold tracking-widest mb-2 uppercase">New Trophy Earned!</div>
            {newAchievements.map(id => {
              const ach = ACHIEVEMENTS.find(a => a.id === id);
              return (
                <div key={id} className="flex items-center justify-center gap-4">
                  <span className="text-4xl">{ach?.icon}</span>
                  <div className="text-left">
                    <div className="text-xl font-bold italic ff7-text-shadow uppercase">{ach?.name}</div>
                    <div className="text-xs opacity-70">{ach?.description}</div>
                  </div>
                </div>
              );
            })}
            <div className="mt-4 text-[10px] opacity-40 uppercase">Click to dismiss</div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Goal Form Modal */}
      <AnimatePresence>
        {showGoalForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="ff7-window w-full max-w-lg p-8"
            >
              <h2 className="text-2xl font-pixel mb-6 ff7-text-shadow italic">NEW CUSTOM GOAL</h2>
              <form onSubmit={handleAddCustomGoal} className="space-y-4">
                <div>
                  <label className="ff7-stat-label block mb-1">GOAL NAME</label>
                  <input name="name" required className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none" placeholder="Read 5 Books" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="ff7-stat-label block mb-1">CATEGORY</label>
                    <select name="category" className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none">
                      <option value="Spirit">SPIRIT (Mental)</option>
                      <option value="Strength">STRENGTH</option>
                      <option value="Speed">SPEED</option>
                      <option value="Endurance">ENDURANCE</option>
                    </select>
                  </div>
                  <div>
                    <label className="ff7-stat-label block mb-1">UNIT</label>
                    <input name="unit" required className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none" placeholder="Books/Pages/Hours" />
                  </div>
                </div>
                <div>
                  <label className="ff7-stat-label block mb-1">TARGET VALUE</label>
                  <input name="targetValue" type="number" required className="w-full bg-black/50 border border-[#e7e7e7] p-2 focus:outline-none" />
                </div>
                <div className="flex gap-4 pt-4">
                  <button type="submit" className="ff7-window flex-1 py-3 ff7-button justify-center font-bold">
                    CREATE GOAL
                  </button>
                  <button type="button" onClick={() => setShowGoalForm(false)} className="ff7-window flex-1 py-3 ff7-button justify-center font-bold text-red-400">
                    CANCEL
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
