"""Blender en segundo plano. Coordenadas Z arriba, frente hacia -Y."""
import bpy
import numpy as np
from math import sin, cos, pi, radians
from mathutils import Vector, Euler
from mathutils.bvhtree import BVHTree
from pathlib import Path
import sys

source, output = map(Path, sys.argv[-2:])
scene = bpy.context.scene
scene.render.fps = 24
# Paños de la hoja aprobada y pinceladas de veta, pespunte, pátina y paja.
samples = dict(face=(221,98,298,191), hair=(234,62,288,93), shield=(239,160,283,184),
               mail=(194,270,323,382), scarf=(211,193,310,245), metal=(350,202,389,256),
               hide=(88,374,119,431), arm=(132,261,157,330), pants=(191,496,232,563),
               boot=(134,688,173,702), buckle=(234,384,291,433))
palette = dict(oak='99502b',pine='d4833d',bark='522934',gold='e0ae35',straw='e3b341',
               stone='9c948a',leaf='4a6634',fir='354b35',lime='668a3a',linen='ffdfa2',
               red='c94a3b',light='ffed72',water='b7d8ed',
               rust='c4532f',cream='fff2d1',peach='df7952',plum='413b40',
               jade='4e8f4a',berry='e85221',silver='c3c6cf',amber='ff8f1d')
# Frontal crops from the approved sheets (coordinates in the 1672 x 941 originals).
portraits = {'linenFace':('01-hortelano',241,128,342,242),
             'capFace':('03-hondero',251,116,339,209),
             'poorFace':('05-salteador',233,94,327,237),
             'cartFace':('04-carretero',187,234,277,333)}
atlas = bpy.data.images.new('Tejidos',width=512,height=512,alpha=False)
sheet = bpy.data.images.load(str(source))
pixels = np.array(sheet.pixels[:]).reshape(sheet.size[1],sheet.size[0],4)[::-1]
canvas = np.zeros((512,512,4),np.float32)
canvas[:,:,3] = 1
rects = {}
rng = np.random.default_rng(1331)
for i,key in enumerate([*samples,*palette,*portraits]):
    row,col = divmod(i,6)
    a,b = col*85,row*85
    rects[key] = (a+6,b+6,73,73)
    v,u = np.clip((np.mgrid[0:85,0:85]-6)/73,0,1)
    if key in portraits:
        sheet_name,x,y,X,Y=portraits[key]
        image=bpy.data.images.load(str(source.parents[1]/'direccion-arte'/'hojas'/(sheet_name+'-hoja-clanes.png')))
        data=np.empty(image.size[1]*image.size[0]*4,np.float32)
        image.pixels.foreach_get(data)
        color=data.reshape(image.size[1],image.size[0],4)[::-1][(Y-v*(Y-y)).astype(int),(x+u*(X-x)).astype(int),:3]
        bpy.data.images.remove(image)
    elif key=='shield':
        grain = u+.014*np.sin(v*11+u*28)
        plank = (grain*5)%1
        stain = .87+.22*v+.09*np.sin(99*grain)-.39*(plank<.062)+.18*(plank>.92)
        color = np.array([.72,.392,.174])*stain[:,:,None]
    elif key in samples:
        x,y,X,Y = samples[key]
        color = pixels[(Y-v*(Y-y)).astype(int),(x+u*(X-x)).astype(int),:3]
    else:
        base = np.array(list(bytes.fromhex(palette[key])))/255
        grain = u + .03*np.sin(6*v+u*7)+.012*np.sin(13*v+u*15)
        stroke = .83+.21*v+.045*np.sin(45*grain)+.035*np.cos(90*grain)+rng.normal(0,.018,u.shape)
        if key in ('leaf','lime','fir'):
            leaves=np.sin(32*u+np.sin(v*26)*2)+np.sin(v*39+u*8)
            stroke += .16*(leaves>.6)-.16*(leaves<-.55)
        if key in ('oak','pine','bark','straw','gold'):
            stroke += .13*(np.sin(grain*56)>.8)-.19*(np.sin(grain*56)<-.8)
        if key=='red':
            stroke = .97+.05*v+.027*np.sin(13*grain)
        if key in ('jade','plum'):
            stroke -= .2*(np.minimum(abs(np.sin((u+v)*12)),abs(np.sin((u-v)*12)))<.18)
            stroke += .22*((v>.86)&(v<.91)&(np.sin(55*u)>0))
        stroke += .14*(v>.96)-.16*(v<.06)
        color = base*stroke[:,:,None]
    if key=='peach':
        color += np.exp(-((u-.53)**2+(v-.59)**2)*32)[:,:,None]*np.array([.28,.35,.24])
    if key in ('silver','metal'):
        shine=np.exp(-((u-.4+v*.32)**2)*135)+.35*(np.sin(73*u-42*v)>.989)
        color=np.minimum(1,color+.4*shine[:,:,None])
    if key=='mail':
        # Stitched, puffed diamonds. Keep the toggles on the centre seam.
        seams = np.minimum(abs(np.sin((u+v)*14)),abs(np.sin((u-v)*14)))
        relief = .91+.32*seams-.36*(seams<.129)+.18*((seams>.15)&(seams<.26))
        color = (.44*color+.56*np.array([.19,.428,.692]))*relief[:,:,None]
        color = np.where(((abs(u-.5)<.087)&(v>.14)&(v<.77))[:,:,None],
                         pixels[(382-v*112).astype(int),(194+u*129).astype(int),:3],color)
    canvas[b:b+85,a:a+85,:3] = color
# Four inset swatches in the old needle patch keep the other atlas UVs stable.
a,b,_,_=rects.pop('fir')
for i,(key,tone) in enumerate([('sack','b9a27a'),('brim','e3b341'),('shingle','8a5a2b'),('wear','b98248')]):
    x,y=a-5+i%2*42,b-5+i//2*42
    rects[key]=(x+4,y+4,33,33)
    v,u=np.clip((np.mgrid[0:42,0:42]-4)/33,0,1)
    if key=='brim':
        stain=.532+.061*v+.019*np.sin(u*49)+.018*np.sin(v*31)
    elif key=='sack':
        stain=.72+.08*v+.03*np.sin(u*28)
    else:
        grain=v+.014*np.sin(8*u+9*v)
        stain=.89+.058*np.sin(67*grain)+.08*np.cos(26*grain)+.13*(u>.9)-.14*(u<.08)
        if key=='wear':
            stain*=.78
    canvas[y:y+42,x:x+42,:3]=np.array(list(bytes.fromhex(tone)))/255*stain[:,:,None]
atlas.pixels.foreach_set(canvas.clip(0,1).ravel())
atlas.filepath_raw = str(output/'tela.png')
atlas.file_format = 'PNG'
atlas.save()
material = bpy.data.materials.new('Edran')
material.use_nodes = True
tree = material.node_tree
texture = tree.nodes.new('ShaderNodeTexImage')
texture.image = atlas
tree.links.new(texture.outputs[0],tree.nodes.get('Principled BSDF').inputs['Base Color'])

patina = {}

def start():
    patina.clear()
    global verts, faces, patches, bones, groups, current
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    verts,faces,patches,bones,groups,current = [],[],[],{}, {},'raiz'

def bone(name,xyz,parent='raiz'):
    global current
    current = name
    bones[name] = (xyz,parent)

def face(ids,paint,uv):
    faces.append(ids)
    a,b,w,h = rects[paint]
    patches.extend([((a+u*w)/512,(b+v*h)/512) for u,v in uv])

# Profiles are (height, radius, depth, forward offset). The rings can lean independently.
def loft(p,paint,profile,n=8,rot=(0,0,0),square=False):
    rotation = Euler(tuple(map(radians,rot))).to_matrix()
    rings = []
    for z,r,d,*offset in profile:
        ring = []
        for j in range(n):
            angle = 2*pi*(j+(.5 if square else 0))/n
            x,y = sin(angle),-cos(angle)
            if square:
                x,y = np.sign(x)*min(1,2.13*abs(x)),np.sign(y)*min(1,2.13*abs(y))
            ring.append(len(verts))
            groups.setdefault(current,[]).append(len(verts))
            verts.append(Vector(p)+rotation@Vector((x*r,y*d+(offset[0] if offset else 0),z)))
        rings.append(ring)
    for k,(low,high) in enumerate(zip(rings,rings[1:])):
        for j in range(n):
            t = (j+1)%n
            patch = paint
            if (paint=='face' or paint in portraits) and not (cos((j+.5)*2*pi/n)>.05):
                patch = 'hair'
            if square:
                u,U = 0,1
            elif paint in portraits or paint in ('face','scarf','mail','arm'):
                u,U = [.5+.5*sin(2*pi*l/n) for l in (j,t)]
            else:
                u,U = (j%(n//2))/(n//2),(j%(n//2)+1)/(n//2)
            v,V = [(l[0]-profile[0][0])/(profile[-1][0]-profile[0][0]) for l in profile[k:k+2]]
            face([low[j],low[t],high[t],high[j]],patch,[(u,v),(U,v),(U,V),(u,V)])
    for ring in [rings[0][::-1],rings[-1]]:
        face(ring,'hair' if (paint=='face' or paint in portraits) else paint,[(.5+.5*sin(i*2*pi/n),.5+.5*cos(i*2*pi/n)) for i in range(n)])

def roundel(x,y,z,r,d,h,paint,rot=(0,0,0),n=7):
    loft((x,y,z),paint,[(-h,r*.48,d*.48),(-.2*h,r,d),(.55*h,r*.88,d*.88),(h,r*.36,d*.36)],n,rot)

def beam(x,y,z,w,d,h,paint,rot=(0,0,0),edge=.05):
    # Octagonal corners and inset lips carry the highlights.
    r,s = w/2,d/2
    e = min(edge,h*.22,r*.45,s*.45)
    loft((x,y,z),paint,[(-h/2,r-e,s-e),(-h/2+e,r,s),(h/2-e,r,s),(h/2,r-e,s-e)],4 if w<.69 or h<.4 else 8,rot,True)

def pole(a,b,r,paint,n=6):
    axis = Vector(b)-Vector(a)
    rot = axis.to_track_quat('Z','Y').to_euler()
    loft(a,paint,[(0,r,r),(axis.length,r*.89,r*.89)],n,[v*180/pi for v in rot])

def tuft(p,tip,size,paint):
    axis = Vector(tip)-Vector(p)
    rot = axis.to_track_quat('Z','Y').to_euler()
    loft(p,paint,[(0,size*.5,size*.4),(axis.length*.43,size,size*.55),(axis.length,.009,.008,-size*.45)],5,[v*180/pi for v in rot])

def soldier(name):
    global current
    start()
    scout,farmer,sling,tank,thief = [name==s for s in troops]
    lift = 1.913 if scout else 0
    bulk = 1.08 if tank else .77 if sling else .84 if thief else 1
    bone('raiz',(0,0,0),None)
    for sign in [-1,1]:
        x = sign*.31*bulk
        bone('pie'+str(sign),(x,0,1.02+lift))
        if scout:
            # Stagger the feet so the two shafts stay separate in a side lunge.
            pole((x*1.51,-x,0),(x,0,lift+.21),.125,'pine')
            beam(x,0,lift-.05,.42,.52,.115,'pine')
            pole((x*1.51,-x,0),(x*1.47,-.92*x,.2),.156,'silver')
            for z in [.46,1.21]:
                y=x*(1-z/(lift+.21))
                pole((x+y*.51,-y,z-.13),(x+y*.51,-y,z),.148,'bark')
        foot_start=len(verts)
        # Thick outsole, turned-up toe and folded cuff.
        loft((x,-.108,lift),'hide',[(0,.218,.34),(.058,.26,.387),(.164,.254,.386),(.28,.194,.236,.084)],8,(0,0,sign*10))
        loft((x,0,lift),'hide',[(.161,.186,.19),(.41,.207,.213),(.44,.245,.25),(.58,.24,.247)],7)
        loft((x,0,lift),'pants',[(.462,.174,.18),(.63,.223,.227,-.06),(.93,.264,.25),(1.25,.205,.218)],7)
        for point in verts[foot_start:]:
            point.x=x+(point.x-x)*bulk*.88
            point.z=lift+(point.z-lift)*1.16
    bone('pecho',(0,0,1+lift))
    tunic='plum' if thief else 'jade' if farmer else 'mail'
    belly=.47 if farmer else .325*bulk
    loft((0,0,lift),tunic,[(.85 if farmer else 1.04,.535*bulk,.36*bulk),(1.28,.51*bulk,belly),
         (1.46,.469*bulk,belly),(1.84,.545*bulk,belly),(2.17,.54*bulk,.323*bulk),(2.34,.28,.233)],12)
    belt='scarf' if sling else 'pine' if thief else 'hide'
    loft((0,0,lift),belt,[(1.29,.54*bulk,belly+.036),(1.46,.499*bulk,belly+.031)],12)
    if thief or farmer or sling:
        beam(.22,-.31,1.162,.212,.069,.209,'linen' if sling else 'hide',(0,14,19))
    else:
        beam(0,-belly-.04,1.376+lift,.268,.086,.188,'gold')
        beam(0,-belly-.088,1.376+lift,.157,.018,.094,'hide')
    if not sling:
        loft((0,-.05,lift+2.21),'red' if thief else 'scarf',
             [(-.19,.17,.24,-.124),(-.04,.386,.389),(.086,.373,.35),(.15,.322,.29)],10)
    if thief:
        loft((.34,.41,1.93),'sack',[(-.27,.11,.15),(-.18,.224,.218),
             (.024,.245,.202),(.179,.146,.144),(.226,.068,.063),(.299,.111,.092)],9,(-16,13,0))
        pole((.38,.46,2.108),(.39,.48,2.16),.099,'oak',8)
    elif farmer or sling:
        basket_start=len(verts)
        if farmer:
            for z in (1.62,1.87,2.014):
                pole((.06,.513,z-.037),(.06,.513,z),.414 if z>1.8 else .319,'oak',9)
            for j in range(5):
                tuft((.19,.56,1.97),(.31+j*.06,.55,2.44-.049*j),.067,'straw')
        loft((.06,.513,1.75) if farmer else (.39,-.098,1.29),'pine' if farmer else 'oak',[(-.324,.23,.19),(.14,.39,.27),(.22,.36,.25),(.27,.4,.28)],9)
        for i in range(3):
            roundel((i-1)*.17+(.0 if farmer else .39),.54 if farmer else -.098,2.08 if farmer else 1.59,.125,.124,.135,'stone' if sling else 'amber',n=5)
        if farmer:
            for point in verts[basket_start:]:
                point.x-=.57
                point.y+=.11
                point.z+=.23
    bone('cabeza',(0,0,lift+2.31),'pecho')
    head=lift+2.31
    skin={'hortelano':'linenFace','hondero':'capFace','salteador':'poorFace','carretero':'cartFace'}.get(name,'face')
    loft((0,-.255 if thief or farmer else -.126,head),skin,[(0,.147,.156,-.056),(.09,.241,.225,-.034),
         (.316,.283,.275),(.46,.265,.25),(.53,.211,.195)],12,(-24 if farmer else -12,0,0))
    for side in [-1,1]:
        if not thief:
            roundel(side*.27,-.106,head+.255,.059,.068,.091,'arm',n=5)
        if scout or tank:
            roundel(side*.108,-.323,head+.416,.115,.046,.026,'bark',(-8,-side*14,side*20),n=5)
    roundel(0,-.48 if thief or farmer else -.35,head+.298,.058 if sling else .079,.069,.069,'peach',n=5)
    if thief:
        loft((0,.044,2.58),'red',[(-.39,.444,.347),(-.044,.37,.329),(.26,.33,.34),
              (.466,.243,.226,.205),(.65,.152,.134,.51),(.804,.017,.024,1.06)],10)
        for side in [-1,1]:
            loft((side*.244,-.241,2.58),'red',[(-.354,.155,.112),(.049,.079,.116),(.259,.103,.141)],6,(0,-side*7,0))
        loft((0,-.251,2.825),'red',[(-.014,.299,.132),(.074,.256,.156),(.365,.094,.126,.42)],8)
    else:
        roundel(0,-.04,head+.518,.325,.324,.154,'hair',n=9)
    if farmer:
        # Brim spans 1.2 shoulder widths, tipped back to uncover the eyes.
        loft((0,-.023,2.826),'brim',[(-.051,.801,.502),(.002,.808,.517),(.068,.33,.304),
              (.178,.289,.264),(.451,.062,.064)],16,(-19,0,0))
        loft((0,-.023,2.826),'jade',[(.085,.343,.317),(.145,.317,.29)],12,(-19,0,0))
    elif sling:
        roundel(.071,.01,2.87,.386,.348,.193,'mail',(8,18,0))
        roundel(-.09,-.291,2.845,.314,.191,.047,'mail',(-12,13,0))
    elif not thief:
        for j in range(5):
            a=j*2*pi/5
            tuft((.162*sin(a),-.153*cos(a),head+.429),(.254*sin(a)-.073,-.296*cos(a),head+.562+.039*sin(2*a+.3)),.124,'hair')
    for s in [-1,1]:
        x=s*.551*bulk
        bone('brazo'+str(s),(x,0,2.119+lift),'pecho')
        up=sling and s<0
        elbow=(x*1.46,-.12,2.32+lift) if up else (x*1.26,-.113,1.72+lift)
        hand=(x*1.23,-.24,2.914) if up else (x*1.22,-.62 if tank else -.393,(1.546 if tank else 1.388)+lift)
        roundel(x*1.22,-.047,(2.17 if up else 1.93)+lift,.221*bulk,.22*bulk,.35,
                'linen' if farmer else 'arm',(3,-s*16,0))
        if tank or (scout and s==1):
            rot=(0,s*16,0)
            shoulder=len(verts)
            loft((x,-.01,2.124+lift),'silver' if scout else 'metal',
                 [(-.13,.275,.28),(-.05,.27,.28),(.139,.225,.23),(.21,.101,.128)],8,rot)
            pole((x,-.01,2.001+lift),(x,-.01,2.066+lift),.302,'silver',8)
            if scout:
                pivot=Vector((x,0,2.001+lift))
                for i in range(shoulder,len(verts)):
                    verts[i]=pivot+(verts[i]-pivot)*1.22
        pole(elbow,hand,.185*bulk,'hide' if not sling else 'arm',7)
        roundel(*hand,.183*bulk,.192*bulk,.195*bulk,'hide' if tank else 'arm',n=6)
        roundel(hand[0]-s*.126,hand[1]-.099,hand[2]+.049,.068,.089,.106,'arm',n=4)
    current='brazo-1'
    x=-.551*bulk*1.22
    if sling:
        bone('honda',(x,-.24,2.914),current)
        for side in [-1,1]:
            pole((x,-.24,2.914),(x+.37,-.28+side*.06,3.291),.025,'hide')
            pole((x+.37,-.28+side*.06,3.291),(.88,-.14+side*.096,3.43),.024,'oak')
        roundel(.91,-.14,3.418,.185,.152,.104,'hide')
        roundel(.91,-.14,3.497,.133,.106,.098,'stone')
    elif tank:
        current='raiz'
        for s in [-1,1]:
            pole((s*.738,-.664,1.323),(s*.705,-3.97,1.041),.078,'oak')
            for i in range(2):
                beam(s*.737,-2.746,.665+i*.34,.14,2.321,.33,'pine' if i else 'oak')
            for k,r in enumerate([.622,.544,.153]):
                pole((s*(.74+k*.095),-2.811,.62),(s*(.965+k*.06),-2.811,.62),r,['metal','shield','gold'][k],10)
            for j in range(3):
                a=j*pi/3
                pole((s*1.025,-2.811-.493*sin(a),.62-.493*cos(a)),
                     (s*1.025,-2.811+.493*sin(a),.62+.493*cos(a)),.045,'bark',4)
        for y in [-1.61,-3.893]:
            beam(0,y,.808,1.57,.134,.679,'shield')
        for i in range(2):
            y=-2.218-i*1.004
            loft((0,y,1.15),'linen',[(-.616,.465,.33),(-.16,.684,.546),(.279,.571,.41),(.418,.317,.251)],7)
            roundel(0,y,1.547,.324,.263,.106,'straw',n=5)
            for j in range(2):
                tuft((.21,y,1.54),(.37+j*.11,y-.13,1.792-.071*j),.064,'straw')
    else:
        pole((x,-.393,.036 if farmer else .79+lift),(x,-.393,3.195 if farmer else 2.38+lift),.056,'pine')
        if farmer:
            beam(x-.179,-.521,3.094,.509,.134,.271,'metal',(18,-14,0))
        elif scout:
            tuft((x,-.421,4.28),(x,-.421,4.923),.192,'silver')
            pole((x,-.421,4.233),(x,-.421,4.383),.096,'gold')
            current = 'brazo1'
            # Round oak buckler with a hammered lip and a relief water drop.
            start_shield=len(verts)
            for j,r in enumerate([.56,.528,.47]):
                pole((-x,-.535-j*.047,3.564),(-x,-.656-j*.047,3.564),r,['metal','silver','shield'][j],14)
            loft((-x,-.79,3.564),'gold',[(-.27,.056,.043),(-.161,.173,.077),(-.059,.181,.083),
                  (.094,.099,.064),(.32,.007,.007)],7)
            grip=Vector((-x,-.535,3.564))
            tilt=Euler((radians(-34),0,radians(-28))).to_matrix()
            for i in range(start_shield,len(verts)):
                verts[i]=grip+Vector((.085,-.06,-.24))+tilt@(verts[i]-grip)
        else:
            roundel(x,-.421,2.26,.15,.146,.264,'bark')
    if scout:
        for side in [-1,1]:
            current='pie'+str(side)
            for z in [.53,1.27]:
                for slope in [-1,1]:
                    y=side*.31*(1-z/(lift+.21))
                    x=side*.31+.51*y
                    pole((x-.111,-y-.106,z-.09*slope),(x+.111,-y-.106,z+.09*slope),.041,'straw',4)
    if thief or tank:
        for joint,(pivot,parent) in bones.items():
            if joint=='raiz' or joint.startswith('pie'): continue
            rotation=Euler((radians(15 if thief else 24),0,0)).to_matrix()
            base=Vector((0,0,1.22))
            bones[joint]=(base+rotation@(Vector(pivot)-base),parent)
            for i in groups[joint]:
                verts[i]=base+rotation@(verts[i]-base)

def house(style):
    start()
    bone('raiz',(0,0,0),None)
    if style=='granero':
        # Broad gambrel, loft and two outward swinging, cross-braced doors.
        beam(0,0,.134,3.94,2.95,.269,'stone')
        beam(0,1.26,1.28,3.71,.19,2.29,'bark')
        for side in [-1,1]:
            for j in range(6):
                beam(side*1.78,j*.46-1.15,1.31,.19,.456,2.39,'rust' if j%3 else 'oak')
            for f in [-1,1]:
                beam(side*1.8,f*1.36,1.32,.197,.236,2.56,'pine')
                beam(side*1.8,f*1.36,.37,.272,.3,.53,'stone')
            beam(side*1.47,-1.34,1.37,.599,.198,2.23,'rust')
            # Hinges and open leaves
            for x,z,w,h,tilt,paint in [(1.57,1.22,.93,1.86,0,'oak'),(1.57,1.22,.114,2,24,'pine'),
                                        (1.57,1.22,.114,2,-24,'pine'),(1.114,1.24,.135,2.12,0,'pine')]:
                beam(side*x,-1.68 if tilt else -1.53,z,w,.137,h,paint,(0,tilt,-side*18))
            for j in range(2):
                beam(side*.61,-.49,.573+j*.664,1.19,1.05,.64,'straw')
                for f in [-1,1]:
                    beam(side*.61+f*.289,-.49,.573+j*.664,.058,1.09,.655,'oak')
            for k,(x,z,width,angle) in enumerate([(1.626,2.863,1.581,57),(.616,3.807,1.52,22)]):
                for row in range(3):
                    dx=(row-1)*width/3
                    for j in range(7):
                        # Offset joints and scatter worn tips across the courses.
                        paint='wear' if (j*7+row*11+k*5)%13<2 else 'shingle'
                        beam(side*(x+dx*cos(radians(angle))),.47*(j-3)+.064*(row%2),z-dx*sin(radians(angle)),
                             width*.35,.47,.128,paint,(0,side*(angle+4),0))
                beam(side*x,-1.686,z,width+.12,.14,.21,'pine',(0,side*angle,0))
        for f in [-1,1]:
            beam(0,f*1.361,2.266,3.77,.234,.236,'pine')
            for j,w in enumerate([3.49,3.1,2.68,2.26,1.71,.76]):
                beam(0,f*1.29,2.48+j*.268,w,.19,.298,'rust')
        beam(0,0,4.113,.209,3.46,.209,'pine')
        beam(0,-1.45,3.03,1.164,.148,1.193,'bark')
        for side in [-1,1]:
            beam(side*.627,-1.58,3,.142,.29,1.233,'pine')
            beam(side*.354,-1.653,3.69,.895,.74,.147,'oak',(0,side*28,0))
            beam(side*1.035,-1.449,2.838,.382,.11,.44,'linen')
            beam(side*1.035,-1.52,2.838,.296,.068,.36,'bark')
        beam(0,-1.7,3.534,.185,1.286,.192,'pine')
        pole((-.101,-2.167,3.302),(.101,-2.167,3.302),.218,'metal',10)
        pole((0,-2.353,3.31),(0,-2.353,2.269),.035,'straw')
        roundel(0,-2.353,2.241,.092,.091,.121,'gold')
        bone('bandera',(0,0,4.18))
        pole((0,0,4.18),(0,0,4.89),.037,'gold')
        for j in range(5):
            tuft((0,0,4.42+j*.094),((1-j%2*2)*.181,0,4.666+j*.094),.082,'gold')
    elif style=='casa':
        beam(0,0,.155,3.13,2.173,.309,'stone')
        beam(0,0,.904,2.915,1.936,1.37,'cream')
        for s in [-1,1]:
            for f in [-1,1]:
                beam(s*1.41,f*.934,.876,.186,.236,1.677,'oak')
                beam(s*1.41,f*.934,.301,.282,.323,.477,'stone')
            beam(s*.938,-.989,.921,.592,.169,.629,'bark')
            for j in [-1,1]:
                beam(s*.938+j*.119,-1.089,.943,.178,.061,.416,'light')
            beam(s*.938,-1.11,.637,.63,.2,.124,'oak')
            beam(s*.21,-1.028,.797,.421,.211,1.147,'shield')
            beam(0,s*.997,1.527,3.176,.248,.217,'oak')
            for i in range(4):
                beam(s*1.401,0,1.714+i*.16,.153,1.768-.418*i,.169,'pine')
                # Overlapping courses with half tiles at alternate gable ends.
                left=-1.69
                for j in range(9+i%2):
                    right=min(1.69,(j-3.5-.5*(i%2))*.375+.022*sin(7*i+4*j))
                    if j==8+i%2: right=1.69
                    d=(i+.5)*.332+.018*sin(7*j+4*i)
                    first=len(verts)
                    beam((left+right)/2,s*d,2.418-d*.676+.013*sin(j*4+i),
                         right-left+.009,.46,.132,'rust',(-s*28,0,0),.024)
                    for k in range(first,len(verts)):
                        patina[k]=.87+.28*sin(4*j+9*i)+.24*(k-first==13)
                    left=right
        beam(0,0,2.482,3.47,.239,.216,'rust')
        beam(0,0,.122,1.101,2.628,.244,'stone')
        for i in range(5):
            beam(.97,.354,2.149+i*.151,.476,.519,.158,'stone',(0,0,i%2*5))
        beam(.97,.354,2.89,.591,.609,.124,'stone')
        beam(.519,-1.178,1.101,.184,.192,.306,'light')
        for z in [.93,1.28]:
            beam(.519,-1.178,z,.246,.226,.061,'metal')
        pole((.519,-1,1.41),(.519,-1.22,1.284),.039,'oak')
        bone('bandera',(-.585,-1.243,1.581))
        beam(-.585,-1.243,1.18,.34,.038,.817,'jade')
        beam(-.585,-1.273,1.09,.168,.049,.168,'gold',(0,45,0))
    else:
        for s in [-1,1]:
            for f in [-1,1]:
                beam(s*.653,f*.681,1.94,.191,.197,3.831,'oak')
                beam(s*.653,f*.681,.145,.35,.331,.29,'stone')
                for z in [.409,2.451]:
                    pole((s*.653,f*.681,z),(s*.653,f*.681,z+.107),.173,'straw')
                beam(s*.683,0,1.436,.112,.157,2.701,'pine',(f*31,0,0))
                beam(0,s*.69,1.436,.161,.128,2.701,'pine',(0,f*31,0))
            for j in range(7):
                beam((j-3)*.245,s*.827,2.978,.241,.147,.577+.044*sin(j),'pine')
                beam(s*.834,(j-3)*.248,2.978,.157,.243,.559,'pine')
                beam(s*.49,(j-3)*.286,4.078,1.214,.284,.117,'pine' if j%3 else 'oak',(0,s*31,0))
            pole((s*.419,-1.176,.05),(s*.419,-.962,3.14),.061,'oak')
        for j in range(9):
            pole((-.427,-1.16+j*.024,.345*j+.234),(.427,-1.16+j*.024,.345*j+.234),.05,'pine')
        beam(0,0,2.686,1.879,1.913,.224,'bark')
        beam(0,0,4.418,.174,2.046,.164,'oak')
        for j in range(6):
            roundel(.391+.135*sin(j*3),.24*cos(j),2.912+j*.058,.178,.161,.174,'stone')
        pole((0,0,4.28),(0,0,5.313),.052,'oak')
        bone('bandera',(0,0,5.251))
        for i in range(8):
            beam(.082+i*.174,.056*sin(i),5.042-.015*i,.193,.071,.451-i*.037,'jade',(0,5,0))

def prop(key):
    start()
    if key=='junco':
        for i in range(7):
            x,y = sin(i*6.9),cos(i*6.9)
            tuft((.066*x,.066*y,0),(.292*x,.292*y,.305+i*.073),.064,'wear' if i%2 else 'straw')
        pole((0,0,0),(.06,0,.8),.018,'leaf')
        pole((.06,0,.69),(.073,0,.954),.042,'oak')
    elif key=='empalizada':
        for j in range(5):
            x=(j-2)*.205
            h=1.14+.114*sin(j*4)
            loft((x,0,0),'pine',[(0,.103,.11),(h,.102,.107),(h+.222,.008,.008)],6)
            for z in [.325,.853]:
                pole((x,0,z),(x,0,z+.061),.132,'straw',4)
    elif key=='cerca':
        for s in [-1,1]:
            beam(s*.731,0,.271,.127,.159,.562,'oak',(0,s*6,0))
        for z in [.199,.4]:
            beam(0,0,z,1.699,.102,.128,'pine',(0,3,0))
    elif key=='huerto':
        for i in range(5):
            tuft((0,0,.064),(.352*cos(i*5),.352*sin(i*5),.264+.145*sin(i*9)),.132,'leaf' if i%2 else 'lime')
        for i in range(3):
            roundel(.144*cos(i*2.1),.144*sin(i*2.1),.195,.139,.136,.128,'amber' if i else 'berry',n=5)
    elif key=='roca':
        roundel(0,0,.158,.445,.346,.261,'stone',(9,18,0))
        roundel(.28,.13,.076,.214,.186,.135,'silver')
    elif key=='cuarzo':
        loft((0,0,0),'stone',[(-.08,.76,.62),(.21,.82,.65),(.64,.57,.46),(.81,.32,.29)],7,(0,12,0))
        for x in [-.19,.12]:
            points=[(x-.14,-.615,.18),(x,-.49,.56),(x-.05,-.34,.75),(x+.14,-.04,.81)]
            for a,b in zip(points,points[1:]):
                pole(a,b,.049,'water',5)
        roundel(.14,-.44,.61,.07,.054,.09,'cream',n=4)
    elif key=='arbol':
        pole((0,0,0),(.04,0,2.16),.186,'pine')
        for side in (-1,1):
            pole((0,0,.91),(.72*side,.11,1.83),.102,'oak',5)
        # Three rounded lobes. Project foliage across the cap without radial UV seams.
        for x,y,z,r,paint in [(-.77,.04,1.82,.564,'leaf'),(.75,.03,1.74,.532,'leaf'),
                               (-.05,.37,2.53,.667,'lime')]:
            first,uv=len(faces),len(patches)
            loft((x,y,z),paint,[(h*r,w*r,.92*w*r) for h,w in
                 [(-.87,.45),(-.31,1),(.42,.90),(.9,.43)]],10,(9,x*13,8))
            a,b,w,h=rects[paint]
            for f in faces[first:]:
                for k in f:
                    point=(verts[k]-Vector((x,y,z)))/r
                    patches[uv]=((a+w*(.5+.46*point.x))/512,(b+h*(.5+.36*point.y+.24*point.z))/512)
                    uv+=1

def animate(rig,building,scout):
    for title,duration in ([('idle',48),('trabajar',24),('golpe',12)] if building else
            [('idle',48),('caminar',16),('atacar',15),('trabajar',24),('golpe',9),('casa',18)]):
        rig.animation_data_create()
        rig.animation_data.action = None
        for i in range(9):
            t = i/8
            phase = sin(2*pi*t)
            walk = phase if title=='caminar' else 0
            hit = [0,-.94,1.55,1.31,.68,.35,.18,.08,0][i] if title=='atacar' else 0
            bend = (1-cos(2*pi*t))*.5 if title=='trabajar' else 0
            recoil = sin(pi*t)*(1-t)*1.8 if title=='golpe' else 0
            end = t if title=='casa' else 0
            for b in rig.pose.bones:
                b.rotation_mode = 'XYZ'
                angle = twist = lean = 0
                if b.name=='pecho':
                    angle = .45*bend+.21*hit-.44*recoil+.044*phase
                    twist = .173*walk+.31*hit
                    if scout:
                        angle -= .18*hit
                        twist -= .39*hit
                if b.name.startswith('brazo'):
                    s = -1 if '-' in b.name else 1
                    angle = .46*s*walk-.66*bend-(.86 if s<0 else .28)*hit
                    if scout:
                        if s>0:
                            angle += .28*hit
                            twist -= .18*hit
                        else:
                            # Follow through with the spear while the torso stays upright.
                            angle += 1.58*hit
                            b.location.z=.42*hit
                            b.keyframe_insert('location',frame=1+round(t*duration))
                    lean = -s*(.09+end*1.42+recoil*.71)
                if b.name.startswith('pie'):
                    angle = (.32 if '-' in b.name else -.32)*walk-.96*end
                if b.name=='honda':
                    twist=4*pi*t
                if b.name=='bandera':
                    twist = .19*phase+.18*bend
                # Bone Y is vertical, its local Z points toward the viewer.
                b.rotation_euler = (angle,twist,lean)
                if b.name=='raiz':
                    h = 1+.021*phase-.098*abs(hit)-.117*recoil-.05*bend
                    if scout: h+=.077*abs(hit)
                    if building: h = 1-.083*recoil+.018*bend
                    size = max(.015,1-end**5)
                    b.scale = (size/h**.5,size*h,size/h**.5)
                    b.location = (0,.098*walk**2+-.68*end*size,.19*hit-.19*recoil)
                    b.rotation_euler.x = -.21*end
                    for attr in ['scale','location']:
                        b.keyframe_insert(attr,frame=1+round(t*duration))
                b.keyframe_insert('rotation_euler',frame=1+round(t*duration))
        action = rig.animation_data.action
        action.name = title
        track = rig.animation_data.nla_tracks.new()
        track.name = title
        track.strips.new(title,1,action)
        rig.animation_data.action = None

def save(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    if name=='arbol':
        for f in mesh.polygons:
            f.use_smooth=True
    if name in troops:
        # Smooth curved profiles only. Plates, grips and end caps keep crisp cuts.
        for f in mesh.polygons:
            f.use_smooth = len(f.vertices)==4 and abs(f.normal.z)<.91
    mesh.update()
    mesh.uv_layers.new().uv.foreach_set('vector',np.asarray(patches,np.float32).ravel())
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    # Hemispherical vertex AO baked into glTF COLOR_0, independently of the shared fabric UVs.
    tree = BVHTree.FromPolygons(verts,faces)
    light = mesh.color_attributes.new(name='AO',type='BYTE_COLOR',domain='POINT')
    mesh.color_attributes.active_color = light
    rays = [Vector((cos(i*2.4),sin(i*2.4),(i+.5)/8-1)).normalized() for i in range(16)]
    for vertex in mesh.vertices:
        normal = vertex.normal
        origin = vertex.co+normal*.007
        blocked = sum(tree.ray_cast(origin,d if d.dot(normal)>=0 else -d,.44)[0]!=None for d in rays)
        ao = (1-blocked*.032)*min(1,.75+.126*vertex.co.z)
        ao *= patina.get(vertex.index,1)
        light.data[vertex.index].color = (ao,ao,ao+(1-ao)*.134,1)
    if bones:
        bpy.ops.object.armature_add(enter_editmode=True)
        rig = bpy.context.object
        edit = rig.data.edit_bones
        edit.remove(edit[0])
        for key,(point,parent) in bones.items():
            b = edit.new(key)
            b.head,b.tail = point,Vector(point)+Vector((0,0,.22))
            if parent: b.parent = edit[parent]
        bpy.ops.object.mode_set(mode='OBJECT')
        for key,ids in groups.items():
            obj.vertex_groups.new(name=key).add(ids,1,'REPLACE')
        obj.parent = rig
        obj.modifiers.new('Esqueleto','ARMATURE').object = rig
        animate(rig,name in buildings,name=='zanquero')
    scene.frame_set(1)
    print(name, sum(len(f)-2 for f in faces),'triangles',flush=True)
    bpy.ops.export_scene.gltf(filepath=str(output/(name+'.glb')),export_format='GLB',
        export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_yup=True,
        export_vertex_color='ACTIVE',export_animations=bool(bones))
    if name in troops:
        dec = obj.modifiers.new('Distancia','DECIMATE')
        dec.ratio = 1120/sum(len(f)-2 for f in faces)
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_move_to_index(modifier=dec.name,index=0)
        bpy.ops.object.modifier_apply(modifier=dec.name)
        bpy.ops.export_scene.gltf(filepath=str(output/(name+'-lod.glb')), export_format='GLB',
            export_vertex_color='ACTIVE',export_animations=False)
    for action in list(bpy.data.actions):
        bpy.data.actions.remove(action)

troops = ['zanquero','hortelano','hondero','carretero','salteador']
buildings = ['casa','granero','torre']
for key in troops+buildings+['empalizada','junco','cerca','huerto','roca','cuarzo','arbol']:
    (soldier if key in troops else house if key in buildings else prop)(key)
    save(key)
