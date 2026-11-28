/* SIXORA interactions: navigation, scroll choreography and page progress */
const toggle=document.querySelector('.menu-toggle');
const nav=document.querySelector('.nav');

if(toggle&&nav){
  toggle.addEventListener('click',()=>{
    const open=nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded',String(open));
    toggle.textContent=open?'×':'☰';
    toggle.setAttribute('aria-label',open?'Close menu':'Open menu');
  });
  nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded','false');
    toggle.textContent='☰';
    toggle.setAttribute('aria-label','Open menu');
  }));
  document.addEventListener('keydown',(event)=>{
    if(event.key==='Escape'&&nav.classList.contains('open')){
      nav.classList.remove('open');
      toggle.setAttribute('aria-expanded','false');
      toggle.textContent='☰';
      toggle.setAttribute('aria-label','Open menu');
      toggle.focus();
    }
  });
  document.addEventListener('click',(event)=>{
    if(nav.classList.contains('open')&&!nav.contains(event.target)&&!toggle.contains(event.target)){
      nav.classList.remove('open');
      toggle.setAttribute('aria-expanded','false');
      toggle.textContent='☰';
      toggle.setAttribute('aria-label','Open menu');
    }
  });
}

const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Elements are revealed in deliberate groups as each section enters the viewport. */
const revealGroups=[
  {selector:'.hero-copy',effect:'left',delay:0},
  {selector:'.hero-art',effect:'zoom',delay:120},
  {selector:'.hero-features',effect:'right',delay:240},
  {selector:'#about .section-kicker',effect:'up',delay:0},
  {selector:'#about .about-grid h2',effect:'left',delay:100},
  {selector:'#about .about-grid>div',effect:'right',delay:220},
  {selector:'#services .section-kicker',effect:'up',delay:0},
  {selector:'#services .section-heading h2',effect:'left',delay:100},
  {selector:'#services .section-heading p',effect:'right',delay:190},
  {selector:'.service-card',effect:'card',stagger:95},
  {selector:'#projects .section-kicker',effect:'up',delay:0},
  {selector:'#projects .section-heading h2',effect:'left',delay:100},
  {selector:'#projects .section-heading p',effect:'right',delay:190},
  {selector:'.project-card',effect:'card',stagger:140},
  {selector:'.projects-footnote',effect:'up',delay:260},
  {selector:'#team .section-kicker',effect:'up',delay:0},
  {selector:'#team .section-heading h2',effect:'left',delay:100},
  {selector:'#team .section-heading p',effect:'right',delay:190},
  {selector:'.team-grid .member-card',effect:'card',stagger:110},
  {selector:'#approach .section-kicker',effect:'up',delay:0},
  {selector:'#approach .approach-grid>div:first-child',effect:'left',delay:120},
  {selector:'#approach .principles>div',effect:'right',stagger:110},
  {selector:'#discuss .section-kicker',effect:'up',delay:0},
  {selector:'#discuss .idea-copy>*',effect:'left',stagger:110},
  {selector:'#discuss .idea-art',effect:'zoom',delay:180},
  {selector:'#discuss .idea-float',effect:'card',stagger:90},
  {selector:'#contact .contact-panel>*',effect:'up',stagger:100},
  {selector:'.profile-intro>*',effect:'left',stagger:90},
  {selector:'.profile-art',effect:'zoom',delay:180},
  {selector:'.profile-section-heading>*',effect:'up',stagger:100},
  {selector:'.profile-skill-panel',effect:'card',stagger:120},
  {selector:'.profile-highlights>*',effect:'up',stagger:140},
  {selector:'.profile-person-link',effect:'card',stagger:65}
];

const revealElements=new Set();
revealGroups.forEach(group=>{
  const found=document.querySelectorAll(group.selector);
  found.forEach((element,index)=>{
    if(revealElements.has(element)) return;
    revealElements.add(element);
    element.classList.add('scroll-reveal','reveal-'+group.effect);
    const delay=(group.delay||0)+(group.stagger?index*group.stagger:0);
    element.style.setProperty('--reveal-delay',delay+'ms');
  });
});

if(!reduceMotion&&'IntersectionObserver' in window){
  document.documentElement.classList.add('motion-ready');
  const revealObserver=new IntersectionObserver((entries,observer)=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      }
    });
  },{threshold:.13,rootMargin:'0px 0px -8% 0px'});
  revealElements.forEach(element=>revealObserver.observe(element));
}else{
  revealElements.forEach(element=>element.classList.add('is-revealed'));
}

/* Slim reading-position indicator and subtle sticky-header state. */
const progress=document.createElement('div');
progress.className='scroll-progress';
progress.setAttribute('aria-hidden','true');
document.body.appendChild(progress);

let scrollTicking=false;
const updateScrollUI=()=>{
  const root=document.documentElement;
  const maxScroll=root.scrollHeight-window.innerHeight;
  const amount=maxScroll>0?Math.min(100,Math.max(0,(window.scrollY/maxScroll)*100)):0;
  progress.style.transform='scaleX('+(amount/100)+')';
  const header=document.querySelector('.site-header');
  if(header) header.classList.toggle('is-scrolled',window.scrollY>24);
  scrollTicking=false;
};
window.addEventListener('scroll',()=>{
  if(!scrollTicking){
    window.requestAnimationFrame(updateScrollUI);
    scrollTicking=true;
  }
},{passive:true});
window.addEventListener('resize',updateScrollUI,{passive:true});
updateScrollUI();

/* A one-time intro state keeps the opening calm while content farther down reveals on scroll. */
window.addEventListener('load',()=>{
  document.documentElement.classList.add('page-ready');
},{once:true});
/* Touch devices have no hover: tap a member card to switch its blue glow on/off. */
(()=>{
  if(!window.matchMedia('(hover: none) and (pointer: coarse)').matches)return;
  document.querySelectorAll('#team .member-card').forEach(card=>{
    card.addEventListener('pointerup',event=>{
      if(event.pointerType==='touch'||event.pointerType==='pen')card.classList.toggle('touch-glow');
    },{passive:true});
  });
})();

const ideaSubmissionForm = document.querySelector('#idea-submission-form');
if (ideaSubmissionForm) {
  let ideaSubmitting = false;
  ideaSubmissionForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (ideaSubmitting || !ideaSubmissionForm.reportValidity()) return;

    const status = ideaSubmissionForm.querySelector('[data-idea-status]');
    const button = ideaSubmissionForm.querySelector('[data-idea-submit]');
    const formData = new FormData(ideaSubmissionForm);
    const thought = String(formData.get('message') || '').trim();
    const category = String(formData.get('project-type') || '');

    if (thought.length < 10) {
      const field = ideaSubmissionForm.elements.message;
      field.setCustomValidity('Please share at least 10 characters.');
      field.reportValidity();
      field.setCustomValidity('');
      return;
    }

    ideaSubmitting = true;
    button.disabled = true;
    button.textContent = 'Sharing…';
    status.hidden = false;
    status.classList.remove('notice-error');
    status.textContent = 'Submitting your thought securely…';

    try {
      if (!window.CustomerServices) throw new Error('The submission service is unavailable. Please try again.');
      const ideaId = await window.CustomerServices.submitIdea({
        name: String(formData.get('name') || '').trim(),
        email: String(formData.get('email') || '').trim(),
        category,
        thought,
        honeypot: String(formData.get('bot-field') || '')
      });
      if (!ideaId) throw new Error('The submission could not be confirmed.');
      window.location.assign('/thank-you.html?submitted=1');
    } catch (error) {
      const message = String(error && error.message ? error.message : '');
      status.classList.add('notice-error');
      status.textContent = /rate|many submissions|try again later/i.test(message)
        ? 'Too many submissions from this connection. Please try again later.'
        : 'Your thought could not be submitted. Please check the details and try again.';
      button.disabled = false;
      button.textContent = 'Share My Idea ↗';
      ideaSubmitting = false;
    }
  });
}

/* Prevent whitespace-only native field submissions without intercepting valid submissions. */
const inquiryForm=document.querySelector('.contact-form');
if(inquiryForm){
  const requiredTextFields=inquiryForm.querySelectorAll('[required]');
  requiredTextFields.forEach(field=>{
    field.addEventListener('input',()=>{
      field.setCustomValidity('');
    });
  });
  inquiryForm.addEventListener('submit',(event)=>{
    let invalid=false;
    requiredTextFields.forEach(field=>{
      if((field.tagName==='INPUT'||field.tagName==='TEXTAREA')&&field.value.trim()==='' ){
        field.setCustomValidity('Please enter a value, not only spaces.');
        invalid=true;
      }
    });
    if(invalid){
      event.preventDefault();
      requiredTextFields.forEach(field=>{
        if(field.validationMessage)field.reportValidity();
      });
    }
  });
}

/* ============================================================
   DATA-DRIVEN PORTFOLIO
   Team and project details live in /data/portfolio.json.
   GitHub permissions control editors; no client-side secrets.
   ============================================================ */
(async function loadSixoraContent(){
  const scriptUrl=document.currentScript&&document.currentScript.src;
  const portfolioUrl=scriptUrl?new URL('data/portfolio.json',scriptUrl).href:new URL('data/portfolio.json',window.location.href).href;
  const make=(tag,className,text)=>{
    const node=document.createElement(tag);
    if(className)node.className=className;
    if(text!==undefined&&text!==null)node.textContent=String(text);
    return node;
  };
  const addReveal=(node)=>{
    if(document.documentElement.classList.contains('motion-ready')){
      node.classList.add('scroll-reveal','reveal-card','is-revealed');
    }
    return node;
  };
  const initials=(name)=>{
    return String(name||'').trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0)).join('').toUpperCase();
  };
  const renderChips=(items)=>{
    const wrap=make('div','skill-chips');
    (Array.isArray(items)?items:[]).forEach(value=>wrap.appendChild(make('span','',value)));
    return wrap;
  };
  const renderTeamCard=(member,index)=>{
    const article=make('article','member-card'+(index===0?' featured':''));
    const avatar=make('div','member-avatar '+(member.avatarClass||''));
    if(member.avatarHasPhoto)avatar.classList.add('has-photo');
    avatar.setAttribute('aria-hidden','true');
    avatar.appendChild(make('span','avatar-initials',initials(member.name)));
    article.appendChild(avatar);

    const top=make('div','member-top');
    top.appendChild(make('span','',String(index+1).padStart(2,'0')+' / '+(member.group||'SIXORA TEAM').toUpperCase()));
    top.appendChild(make('span','member-symbol',initials(member.name)));
    article.appendChild(top);
    article.appendChild(make('h3','',member.name));
    article.appendChild(make('p','member-role',member.role));
    article.appendChild(make('p','',member.bio));

    const groups=Array.isArray(member.skillGroups)?member.skillGroups:[];
    if(groups.length){
      article.appendChild(make('div','skill-label','CORE SKILLS'));
      article.appendChild(renderChips(groups.flatMap(group=>Array.isArray(group.items)?group.items:[])));
    }
    if(member.profilePath){
      const link=make('a','profile-link','View Full Profile ↗');
      link.href=member.profilePath;
      article.appendChild(link);
    }
    return addReveal(article);
  };
  const renderProjectCard=(project,index)=>{
    const article=make('article','project-card');
    const visual=make('div','project-visual dynamic-project-visual project-tone-'+((index%3)+1));
    visual.setAttribute('aria-hidden','true');
    visual.appendChild(make('span','dynamic-project-mark',String(project.title||'S').slice(0,1).toUpperCase()));
    visual.appendChild(make('span','visual-index',String(index+1).padStart(2,'0')+' / '+String(project.category||'PROJECT').toUpperCase()));
    article.appendChild(visual);

    const info=make('div','project-info');
    const meta=make('div','project-meta');
    meta.appendChild(make('span','',project.category||'PROJECT'));
    meta.appendChild(make('span','project-status',project.status||'IN PROGRESS'));
    info.appendChild(meta);
    info.appendChild(make('h3','',project.title));
    info.appendChild(make('p','',project.description));
    const tags=make('div','project-tags');
    (Array.isArray(project.tags)?project.tags:[]).forEach(tag=>tags.appendChild(make('span','',tag)));
    info.appendChild(tags);
    if(project.url){
      const link=make('a','project-note',(project.note||'Explore project')+' ↗');
      link.href=project.url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      info.appendChild(link);
    }else{
      info.appendChild(make('span','project-note',project.note||'Sixora project'));
    }
    article.appendChild(info);
    return addReveal(article);
  };
  const updateProfile=(member,members)=>{
    const root=document.querySelector('.profile-main[data-member-slug]');
    if(!root)return;
    const heading=root.querySelector('.profile-intro h1');
    if(heading){
      heading.textContent='';
      heading.appendChild(document.createTextNode(member.name||''));
      heading.appendChild(make('span','','.'));
    }
    const role=root.querySelector('.profile-role');
    if(role)role.textContent=member.role||'';
    const summary=root.querySelector('.profile-summary');
    if(summary)summary.textContent=member.profileSummary||member.bio||'';

    const skills=root.querySelector('.profile-detail-grid');
    if(skills){
      skills.textContent='';
      (Array.isArray(member.skillGroups)?member.skillGroups:[]).forEach(group=>{
        const panel=make('article','profile-skill-panel');
        panel.appendChild(make('p','skill-label',group.title||'Skills'));
        panel.appendChild(renderChips(group.items||[]));
        skills.appendChild(panel);
      });
    }
    const directory=root.querySelector('.profile-directory-grid');
    if(directory){
      directory.textContent='';
      members.forEach((person,index)=>{
        const link=make('a','profile-person-link'+(person.slug===member.slug?' is-current':''));
        link.href=person.profilePath||'/#team';
        link.appendChild(make('span','',String(index+1).padStart(2,'0')));
        link.appendChild(document.createTextNode(person.name));
        link.appendChild(make('i','',person.role||''));
        directory.appendChild(link);
      });
    }
  };

  try{
    const response=await fetch(portfolioUrl,{cache:'no-store',headers:{'Accept':'application/json'}});
    if(!response.ok)throw new Error('Portfolio data unavailable');
    const data=await response.json();
    const members=Array.isArray(data.members)?data.members.filter(member=>member&&member.published!==false):[];
    const projects=Array.isArray(data.projects)?data.projects.filter(project=>project&&project.published!==false):[];

    const teamGrid=document.querySelector('#team .team-grid');
    if(teamGrid&&members.length){
      teamGrid.textContent='';
      members.sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0)).forEach((member,index)=>{
        teamGrid.appendChild(renderTeamCard(member,index));
      });
    }
    const projectGrid=document.querySelector('#projects .projects-grid');
    if(projectGrid&&projects.length){
      const orderedProjects=projects.sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0));
      const existingCards=Array.from(projectGrid.querySelectorAll('.project-card'));

      // Keep the carefully designed project preview artwork already in index.html.
      // Only refresh its text and links from the portfolio data. The old renderer
      // removed that artwork and replaced it with a plain initial/letter graphic.
      if(existingCards.length===orderedProjects.length){
        existingCards.forEach((card,index)=>{
          const project=orderedProjects[index];
          const category=card.querySelector('.project-meta > span:first-child');
          const status=card.querySelector('.project-status');
          const title=card.querySelector('.project-info h3');
          const description=card.querySelector('.project-info p');
          const tags=card.querySelector('.project-tags');
          const note=card.querySelector('.project-note');

          if(category)category.textContent=project.category||'PROJECT';
          if(status)status.textContent=project.status||'IN PROGRESS';
          if(title)title.textContent=project.title||'';
          if(description)description.textContent=project.description||'';

          if(tags){
            tags.textContent='';
            (Array.isArray(project.tags)?project.tags:[]).forEach(tag=>{
              tags.appendChild(make('span','',tag));
            });
          }

          if(note){
            const replacement=make(project.url?'a':'span','project-note',(project.note||'Sixora project')+(project.url?' ↗':''));
            if(project.url){
              replacement.href=project.url;
              replacement.target='_blank';
              replacement.rel='noopener noreferrer';
            }
            note.replaceWith(replacement);
          }
        });
      }else{
        projectGrid.textContent='';
        orderedProjects.forEach((project,index)=>{
          projectGrid.appendChild(renderProjectCard(project,index));
        });
      }
    }
    const profileRoot=document.querySelector('.profile-main[data-member-slug]');
    if(profileRoot){
      const slug=profileRoot.getAttribute('data-member-slug');
      const member=members.find(person=>person.slug===slug);
      if(member)updateProfile(member,members);
    }
    document.documentElement.classList.add('content-loaded');
  }catch(error){
    // Keep the original server-rendered content visible as a resilient fallback.
    console.info('Sixora content is using the built-in fallback.',error);
  }
})();
