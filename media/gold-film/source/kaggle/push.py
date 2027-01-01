# push.py <name> '<job json>'  → a PRIVATE Kaggle kernel on 2x T4. Key: ~/.kaggle/access_token (never in the repo)
import sys,json,os,subprocess,tempfile
D=os.path.dirname(os.path.abspath(__file__)); n,job=sys.argv[1:3]; json.loads(job); t=tempfile.mkdtemp(); u=os.environ.get('KUSER','mohitrajput9')
open(t+'/run.py','w').write(open(D+'/run.py').read().replace('@JOB@',job)); json.dump(dict(id=f'{u}/{n}',title=n,code_file='run.py',language='python',kernel_type='script',is_private=True,enable_gpu=True,enable_internet=True,dataset_sources=[],competition_sources=[],kernel_sources=[],model_sources=[]),open(t+'/kernel-metadata.json','w'))
print(subprocess.run(['/tmp/kg/bin/kaggle','kernels','push','-p',t,'--accelerator','NvidiaTeslaT4'],capture_output=True,text=True))
