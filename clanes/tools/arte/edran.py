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
palette = dict(oak='99502b',pine='d4833d',bark='522934',gold='ffbd39',straw='f7ae3e',
               stone='94827c',leaf='80bf27',fir='187457',lime='c1dc49',linen='ffdfa2',
               red='cf3420',coal='373347',light='ffed72',water='29cedc',slate='376397',
               rust='b24021',cream='fff2d1',peach='df7952',soil='853f21',plum='853ac2',
               jade='189975',berry='e85221',silver='c3c6cf',amber='ff8f1d',blue='28528b')
atlas = bpy.data.images.new('Tejidos',width=512,height=512,alpha=False)
sheet = bpy.data.images.load(str(source))
pixels = np.array(sheet.pixels[:]).reshape(sheet.size[1],sheet.size[0],4)[::-1]
canvas = np.zeros((512,512,4),np.float32)
canvas[:,:,3] = 1
rects = {}
rng = np.random.default_rng(1331)
for i,key in enumerate([*samples,*palette]):
    row,col = divmod(i,6)
    a,b = col*85,row*85
    rects[key] = (a+6,b+6,73,73)
    v,u = np.clip((np.mgrid[0:85,0:85]-6)/73,0,1)
    if key=='shield':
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
        if key in ('oak','pine','bark','straw','gold','soil'):
            stroke += .13*(np.sin(grain*56)>.8)-.19*(np.sin(grain*56)<-.8)
        if key in ('jade','red','slate','blue','plum'):
            stroke -= .2*(np.minimum(abs(np.sin((u+v)*12)),abs(np.sin((u-v)*12)))<.18)
            stroke += .22*((v>.86)&(v<.91)&(np.sin(55*u)>0))
        stroke += .14*(v>.96)-.16*(v<.06)
        color = base*stroke[:,:,None]
    if key=='peach':
        color += np.exp(-((u-.53)**2+(v-.59)**2)*32)[:,:,None]*np.array([.28,.35,.24])
    if key=='mail':
        # Stitched, puffed diamonds. Keep the toggles on the centre seam.
        seams = np.minimum(abs(np.sin((u+v)*14)),abs(np.sin((u-v)*14)))
        relief = .91+.32*seams-.36*(seams<.129)+.18*((seams>.15)&(seams<.26))
        color = (.44*color+.56*np.array([.19,.428,.692]))*relief[:,:,None]
        color = np.where(((abs(u-.5)<.087)&(v>.14)&(v<.77))[:,:,None],
                         pixels[(382-v*112).astype(int),(194+u*129).astype(int),:3],color)
    canvas[b:b+85,a:a+85,:3] = color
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

def start():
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
            if paint=='face' and not (cos((j+.5)*2*pi/n)>.05):
                patch = 'hair'
            if square:
                u,U = 0,1
            elif paint in ('face','scarf','mail','arm'):
                u,U = [.5+.5*sin(2*pi*l/n) for l in (j,t)]
            else:
                u,U = (j%(n//2))/(n//2),(j%(n//2)+1)/(n//2)
            v,V = [(l[0]-profile[0][0])/(profile[-1][0]-profile[0][0]) for l in profile[k:k+2]]
            face([low[j],low[t],high[t],high[j]],patch,[(u,v),(U,v),(U,V),(u,V)])
    for ring in [rings[0][::-1],rings[-1]]:
        face(ring,'hair' if paint=='face' else paint,[(.5+.5*sin(i*2*pi/n),.5+.5*cos(i*2*pi/n)) for i in range(n)])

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
    lift = .39 if scout else 0
    bulk = 1.14 if tank else .92 if thief else 1
    bone('raiz',(0,0,0),None)
    for sign in [-1,1]:
        x = sign*.266*bulk
        bone('pie'+str(sign),(x,0,1.02+lift))
        if scout:
            pole((x,0,0),(x,0,.77),.091,'oak')
            for z in [.09,.4]:
                pole((x,0,z-.075),(x,0,z),.112,'gold')
        # Thick outsole, turned-up toe and folded cuff.
        loft((x,-.108,lift),'hide',[(0,.218,.34),(.058,.26,.387),(.164,.254,.386),(.28,.194,.236,.084)],8,(0,0,sign*10))
        loft((x,0,lift),'hide',[(.161,.186,.19),(.41,.207,.213),(.44,.245,.25),(.55,.24,.247)],7)
        loft((x,0,lift),'pants',[(.5,.174,.18),(.63,.223,.227,-.06),(.93,.264,.25),(1.18,.205,.218)],7)
    bone('pecho',(0,0,1+lift))
    tunic='plum' if thief else 'jade' if farmer else 'mail'
    loft((0,0,lift),tunic,[(.88,.625*bulk,.405),(.966,.625*bulk,.41),(1.206,.521*bulk,.334),
         (1.54,.642*bulk,.431),(1.838,.664*bulk,.373),(1.955,.344,.269)],12)
    loft((0,0,lift),'hide',[(1.078,.611*bulk,.405),(1.261,.561*bulk,.368)],12)
    beam(0,-.399,1.172+lift,.303,.106,.214,'gold',edge=.034)
    beam(0,-.461,1.172+lift,.199,.028,.117,'hide')
    beam(-.071,-.48,1.172+lift,.14,.024,.033,'gold')
    band = 'gold' if thief else 'scarf'
    loft((0,-.052,lift),band,[(1.69,.28,.36,-.089),(1.806,.485,.444),(1.939,.5,.451),(2.043,.41,.379)],10,(6,0,0))
    if scout:
        for i in range(2):
            tuft((0,.18,2+lift),(-.65+i*.29,1.12+i*.18,2.36-i*.39+lift),.19,'red')
    if thief:
        # Full linen sack slung off-centre, cinched neck and flared mouth.
        loft((.364,.565,1.5),'linen',[(-.57,.199,.26),(-.46,.405,.399),(-.12,.45,.424),
             (.26,.361,.34),(.49,.121,.126),(.694,.232,.199)],9,(-16,13,0))
        pole((.47,.686,1.89),(.488,.713,1.986),.166,'bark',8)
        for i in [-1,1]:
            pole((.364+i*.26,.948,1.25),(.421+i*.17,.961,1.795),.036,'gold')
    elif farmer or sling:
        loft((.06,.413,1.38),'pine' if farmer else 'oak',[(-.324,.23,.19),(.14,.39,.27),(.22,.36,.25),(.27,.4,.28)],9)
        for i in range(3):
            roundel((i-1)*.17,.48,1.68,.125,.124,.135,'stone' if sling else 'amber',n=5)
    bone('cabeza',(0,0,lift+1.91),'pecho')
    # Raise the chin towards the game camera. Eyebrows slope down to the nose.
    loft((0,-.148,1.923+lift),'face',[(0,.23,.233,-.073),(.109,.326,.331,-.042),
         (.386,.389,.385),(.541,.377,.367),(.644,.287,.26)],12,(-10,0,0))
    for s in [-1,1]:
        if not thief:
            roundel(s*.371,-.103,lift+2.24,.083,.083,.119,'arm',n=5)
        roundel(s*.156,-.424,2.51+lift,.158,.059,.048,'bark',(-8,-s*19,s*20),n=6)
    roundel(0,-.492,2.371+lift,.108,.122,.091,'peach',n=7)
    if thief:
        loft((0,.079,2.33),'plum',[(-.406,.498,.425),(-.071,.488,.429),
             (.29,.46,.476),(.52,.286,.331,.063),(.649,.038,.057,.34)],10)
        for s in [-1,1]:
            loft((s*.335,-.267,2.39),'plum',[(-.419,.186,.155),(.081,.092,.178),(.294,.142,.209)],6,(0,-s*7,0))
        roundel(0,-.258,2.718,.414,.233,.137,'plum',n=9)
        roundel(0,-.422,2.139,.334,.148,.154,'gold')
    else:
        roundel(0,-.056,2.61+lift,.423,.427,.221,'hair',n=10)
        for side in [-1,1]:
            tuft((side*.316,-.153,2.647+lift),(side*.375,-.275,2.29+lift),.112,'hair')
    if farmer:
        loft((0,0,2.676),'straw',[(-.08,.735,.692),(-.024,.78,.699),(.03,.423,.404),(.31,.273,.296)],12,(-12,-6,0))
        loft((0,0,2.676),'jade',[(.042,.429,.409),(.124,.393,.39)],12,(-12,-6,0))
    elif sling:
        roundel(.076,.01,2.704,.48,.437,.234,'blue',(8,18,0))
        roundel(-.09,-.352,2.665,.393,.242,.058,'pine',(-12,13,0))
    elif not thief:
        for j in range(7):
            a = j*2*pi/7
            tuft((.206*sin(a),-.193*cos(a),2.563+lift),(.387*sin(a)-.153,-.472*cos(a),2.748+.163*sin(2*a+.3)+lift),.182,'hair')
    for s in [-1,1]:
        x = s*.689*bulk
        bone('brazo'+str(s),(x,0,1.778+lift),'pecho')
        roundel(x,0,1.607+lift,.28*bulk,.272,.386,'arm',(4,-s*13,0))
        if (s==1 or tank) and not thief:
            rot=(0,s*16,0)
            loft((x,-.01,1.784+lift),'metal',
                 [(-.146,.352,.368),(-.079,.351,.368),(.148,.274,.296),(.251,.136,.157)],9,rot)
            loft((x,-.01,1.784+lift),'silver',[(-.167,.35,.363),(-.12,.38,.397),(-.085,.347,.365)],9,rot)
            for side in [-1,1]:
                roundel(x+side*.163,-.321,1.799+lift,.037,.04,.04,'gold',n=4)
        loft((x*1.15,-.178,1.343+lift),'hide',[(-.201,.192,.192),(.069,.233,.206),(.17,.226,.228)],7,(-35,0,0))
        roundel(x*1.16,-.346,1.126+lift,.227,.238,.246,'arm',n=7)
        roundel(x*1.16-s*.156,-.484,1.175+lift,.087,.108,.144,'arm',n=5)
    current = 'brazo-1'
    x = -.689*bulk*1.16
    if sling:
        for side in [-1,1]:
            pole((x,-.416,1.13),(x+side*.196-.18,-.54,2.162),.037,'oak')
        roundel(x-.18,-.54,2.215,.241,.134,.153,'hide')
        roundel(x-.18,-.54,2.36,.129,.135,.122,'silver')
    elif tank:
        current = 'raiz'
        for s in [-1,1]:
            pole((s*.821,-.425,1.14),(s*.695,-.741,1.143),.098,'oak')
        for i in range(4):
            beam(0,-.735,.365+i*.243,1.52,.189,.24,'pine' if i%2 else 'oak')
        for s in [-1,1]:
            pole((s*.467,-.857,.28),(s*.467,-.857,1.239),.08,'metal')
            for k,r in enumerate([.425,.311,.116]):
                pole((s*(.73+k*.072),-.556,.43),(s*(.86+k*.062),-.556,.43),r,['boot','pine','metal'][k],10)
    else:
        pole((x,-.421,.66+lift),(x,-.421,2.21+lift),.066,'pine')
        if farmer:
            beam(x,-.482,2.15,.45,.13,.248,'metal',(18,0,0))
        elif scout:
            tuft((x,-.421,2.53),(x,-.421,3.35),.192,'silver')
            pole((x,-.421,2.552),(x,-.421,2.7),.096,'gold')
            current = 'brazo1'
            # Round oak buckler with a hammered lip and a relief water drop.
            for j,r in enumerate([.518,.492,.438]):
                pole((-x,-.535-j*.047,1.593),(-x,-.656-j*.047,1.593),r,['metal','silver','shield'][j],14)
            loft((-x,-.764,1.591),'gold',[(-.24,.042,.033),(-.161,.131,.063),(-.059,.137,.071),
                  (.094,.079,.054),(.289,.007,.007)],7,(0,17,0))
        else:
            roundel(x,-.421,2.11,.17,.169,.267,'bark')

def house(style):
    start()
    bone('raiz',(0,0,0),None)
    tower = style=='torre'
    h = 2.75 if tower else 1.63
    w = .76 if tower else 1.24
    roof = dict(torre='jade',casa='rust',granero='straw')[style]
    beam(0,0,.134,2*w+.18,2.14,.289,'stone')
    if not tower:
        if style=='casa':
            beam(0,0,.868,2*w-.086,1.93,1.42,'linen')
        else:
            beam(0,.521,.868,2*w-.086,.93,1.42,'oak')
            for s in [-1,1]:
                beam(s*1.13,0,.868,.167,1.891,1.42,'pine')
            for i in range(5):
                x = ((i%3)-1)*.71+(.34 if i>2 else 0)
                z = .579+.56*(i//3)
                beam(x,-.491,z,.713,.93,.57,'straw',(0,4*i-9,0))
                for f in [-1,1]:
                    beam(x+f*.19,-.491,z,.054,.965,.588,'oak',(0,4*i-9,0))

    for s in [-1,1]:
        for f in [-1,1]:
            beam(s*(w-.074),f*.911,h/2,.24,.244,h+.22,'oak')
            beam(s*(w-.074),f*.911,.319,.31,.317,.51,'stone')
        if tower:
            for slope in [-1,1]:
                beam(s*w,0,1.21,.156,.15,2.54,'pine',(slope*43,0,0))
            beam(0,s,2.12,w*2+.34,.182,.256,'oak')
            beam(s*w,0,2.46,.242,2,.49,'pine')
            for i in range(7):
                beam((i-3)*.258,s,2.5,.24,.178,.68+.094*sin(i*4),'pine')
        elif style=='casa':
            for f in [-1,1]:
                beam(s*.811,f*.989,1,.47,.14,.649,'bark')
                for j in [-1,1]:
                    beam(s*.811+j*.088,f*1.064,1,.129,.055,.426,'light')
                beam(s*.811,f*1.103,.69,.532,.215,.118,'oak')
                beam(s*w,f*.45,1.08,.151,.191,1.215,'oak',(f*40,0,0))
            beam(s*.189,-.998,.687,.367,.219,1.25,'oak')
            beam(s*.19,-1.124,.799,.39,.083,.089,'pine',(0,40*s,0))
            beam(0,0,.123,1.14,2.64,.256,'stone')
        beam(0,s*.986,h-.083,2*w+.327,.241,.235,'oak')
    if tower:
        beam(0,0,2.163,1.91,2.24,.198,'bark')
        h += .535
        for s in [-1,1]:
            for f in [-1,1]:
                beam(s*.66,f*.895,h-.38,.137,.137,1.02,'oak')
    for s in [-1,1]:
        for i in range(5):
            beam(0,s*.976,h+.081+i*.152,w*(1.929-.347*i),.154,.178,'pine')
        beam(0,s*1.09,h+.213,.372,.11,.372,'gold',(0,45,0))
        beam(0,s*1.15,h+.213,.198,.069,.198,'jade',(0,45,0))
        for i in range(4):
            for j in range(8):
                dx = (i+.5)*(w+.29)/4
                beam(s*dx,(j-3.5)*.329,h+.72*w+.14-dx*.72+.026*sin(j*5+i),
                     (w+.29)*.397,.33,.181,roof if (i+3*j)%5 else {'rust':'berry','jade':'fir','straw':'gold'}[roof],
                     (0,s*33,0))
        beam(s*(w+.27)/2,-1.346,h+.377*w-.018,(w+.39)*1.263,.163,.177,'pine',(0,s*36,0))
    top = h+.72*w+.24
    beam(0,0,top,.262,2.86,.234,'oak')
    if style=='casa':
        beam(.799,.529,top-.212,.47,.49,1.265,'stone')
        beam(.799,.529,top+.397,.609,.586,.18,'bark')
        for i in range(3):
            roundel(-1.32,-.61+i*.539,.38,.324,.287,.387,'straw')
            pole((-1.32,-.61+i*.539,.393),(-1.32,-.61+i*.539,.463),.342,'oak',9)
    pole((0,-.67,top),(0,-.67,top+.972),.048,'oak')
    roundel(0,-.67,top+.972,.082,.082,.083,'gold')
    bone('bandera',(0,-.67,top+.868))
    for i in range(6):
        beam(-.069-i*.135,-.67+.046*sin(i),top+.658-.016*i,.157,.054,.421-i*.024,
             'gold' if i==1 else 'jade',(0,-5,0),.009)

def prop(key):
    start()
    if key=='junco':
        for i in range(7):
            x,y = sin(i*6.9),cos(i*6.9)
            tuft((.066*x,.066*y,0),(.292*x,.292*y,.305+i*.073),.064,'leaf' if i%2 else 'lime')
        pole((0,0,0),(.06,0,.8),.018,'fir')
        pole((.06,0,.69),(.073,0,.954),.042,'oak')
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
        for i in [-1,0,1]:
            tuft((i*.171,0,0),(.547*i,0,1-.362*abs(i)),.277,'water' if i else 'slate')
    elif key=='arbol':
        pole((0,0,0),(0,0,1.6),.186,'oak')
        for i in range(5):
            roundel(.45*sin(i*5),.45*cos(i*5),1.33+i*.161,.657,.598,.581,['fir','fir','leaf','leaf','lime'][i],n=7)

def animate(rig,building):
    for title,duration in ([('idle',48),('trabajar',24),('golpe',12)] if building else
            [('idle',48),('caminar',16),('atacar',15),('trabajar',24),('golpe',9),('casa',18)]):
        rig.animation_data_create()
        rig.animation_data.action = None
        for i in range(9):
            t = i/8
            phase = sin(2*pi*t)
            walk = phase if title=='caminar' else 0
            hit = [0,-.3,-.8,-.94,1.55,1.31,.68,.18,0][i] if title=='atacar' else 0
            bend = (1-cos(2*pi*t))*.5 if title=='trabajar' else 0
            recoil = sin(pi*t)*(1-t)*1.8 if title=='golpe' else 0
            end = t if title=='casa' else 0
            for b in rig.pose.bones:
                b.rotation_mode = 'XYZ'
                angle = twist = lean = 0
                if b.name=='pecho':
                    angle = .45*bend+.21*hit-.44*recoil+.044*phase
                    twist = .173*walk+.31*hit
                if b.name.startswith('brazo'):
                    s = -1 if '-' in b.name else 1
                    angle = .46*s*walk-.66*bend-(.86 if s<0 else .28)*hit
                    lean = -s*(.09+end*1.42+recoil*.71)
                if b.name.startswith('pie'):
                    angle = (.54 if '-' in b.name else -.54)*walk
                if b.name=='bandera':
                    twist = .19*phase+.18*bend
                # Bone Y is vertical, its local Z points toward the viewer.
                b.rotation_euler = (angle,twist,lean)
                if b.name=='raiz':
                    h = 1+.021*phase-.098*abs(hit)-.117*recoil-.05*bend
                    if building: h = 1-.083*recoil+.018*bend
                    size = max(.015,1-end**3)
                    b.scale = (size/h**.5,size*h,size/h**.5)
                    b.location = (0,.098*walk**2+1.42*end,.19*hit-.19*recoil)
                    b.rotation_euler.y = 6.28*end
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
        animate(rig,name in buildings)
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
for key in troops+buildings+['junco','cerca','huerto','roca','cuarzo','arbol']:
    (soldier if key in troops else house if key in buildings else prop)(key)
    save(key)
