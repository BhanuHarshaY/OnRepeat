"""Build the offline exercise index from a downloaded Free Exercise DB dist/exercises.json."""
import json, sys, re
from pathlib import Path
source = json.loads(Path(sys.argv[1]).read_text())
groups = {'quadriceps':'Quads','abdominals':'Abs & core','lats':'Back','middle back':'Back','lower back':'Back','traps':'Back','adductors':'Hips','abductors':'Hips'}
equipment = {'body only':'Bodyweight','kettlebells':'Kettlebell','bands':'Band','e-z curl bar':'EZ bar'}
existing = set(re.findall(r"^ \w+:\['[^']*','([^']*)'", Path('library/moves.js').read_text(),re.M))
rows=[]
for ex in source:
    i = ex['id']
    if i in existing and i!='Seated_Floor_Hamstring_Stretch':continue
    assert re.fullmatch(r'[-A-Za-z0-9_]+',i)
    name=ex['name']
    if i=='Torso_Rotation':name='Torso rotation (exercise ball)'
    if i=='Butterfly':name='Pec deck (butterfly)'
    if i=='Pullups':name='Pull-up'
    if i=='Weighted_Pull_Ups':name='Weighted pull-up'
    muscle=ex['primaryMuscles'][0]
    group=groups.get(muscle,muscle.capitalize())
    tool=equipment.get(ex['equipment'],ex['equipment'].capitalize())
    if 'Smith' in name:tool='Smith machine'
    if i.startswith('Leverage_'):tool='Plate-loaded'
    mode={'Dumbbell':'Each hand','Bodyweight':'Bodyweight','Plate-loaded':'Per side'}.get(tool,'Total weight')
    if i.startswith('Weighted_'):mode='Added weight'
    if i in ['Goblet_Squat','Dumbbell_Pullover','Dumbbell_Overhead_Triceps_Extension']:mode='Total weight'
    if ex['category']=='stretching':group='Mobility';mode='Seconds'
    if ex['category']=='cardio':group='Cardio';mode='Minutes'
    if ex['category'] in ['olympic weightlifting','strongman']:group='Full body'
    if i in ['Burpees','Jumping_Jacks']:mode='Bodyweight'
    if i in ['Wall_Sit','Side_Plank','Dead_Hang']:mode='Seconds'
    target=', '.join(dict.fromkeys(ex['primaryMuscles']+ex['secondaryMuscles'])).capitalize()
    rows.append([i,name,group,tool,mode,target,'|'.join(ex['instructions'])])
Path('library/catalog.js').write_text('// Free Exercise DB • see CREDITS.md\nconst catalogRows=[\n'+',\n'.join(json.dumps(r,ensure_ascii=False) for r in rows)+'\n]\nmodule.exports = catalogRows\n')
print(len(rows),'additional entries')
