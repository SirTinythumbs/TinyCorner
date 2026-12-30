// The desktop and preview server share this list of hosted cartridges.
function cartridge(id,name,author,description,rom=id+'.sfc'){
  return Object.freeze({id,name,author,description,rom,snes:true,tag:'SUPER NINTENDO',columns:1,rows:1,
    controls:'Click the game to focus. Enter starts, arrow keys move, and Z / X press A / B. Change keys in Control Settings.'})
}

export const snesGames=Object.freeze([
  cartridge('bustamove','Bust-A-Move','Taito',
    'Aim, bank shots off the walls and match three bubbles of the same color.','bust-a-move.sfc'),
  cartridge('tetrisdrmario','Tetris & Dr. Mario','Nintendo',
    'Clear lines, bust viruses or race a friend in Mixed Match.'),
  cartridge('tetris2','Tetris 2','Nintendo',
    'Line up three blocks of the same color to clear the flashing targets.'),
  cartridge('tmntfighters','TMNT: Tournament Fighters','Konami',
    'Choose a fighter and face the Turtles and their rivals in one-on-one bouts.'),
  cartridge('tmntiv','TMNT IV: Turtles in Time','Konami',
    'Chase Shredder through history alone or team up with a second player.'),
  cartridge('punchout','Super Punch-Out!!','Nintendo',
    'Read your opponent’s tells, dodge the next swing and land a knockout.'),
  cartridge('mariokart','Super Mario Kart','Nintendo',
    'Race for a gold cup or pop a friend’s balloons in Battle Mode.'),
  cartridge('nbajamte','NBA Jam: Tournament Edition','Midway',
    'Pick a duo and take to the court for two-on-two basketball and high-flying dunks.'),
  cartridge('fzero','F-Zero','Nintendo',
    'Pilot a hovercraft around futuristic circuits and hit the boost on the final straight.'),
  cartridge('dkccompetition','Donkey Kong Country: Competition Cartridge','Rare',
    'Race the clock for a high score in this timed competition edition.')
])
