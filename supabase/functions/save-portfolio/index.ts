import { createClient } from 'jsr:@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
  const githubToken = Deno.env.get('SIXORA_GITHUB_TOKEN');
  if (!supabaseUrl || !publishableKey || !githubToken) {
    return new Response(JSON.stringify({ error: 'Server configuration is incomplete' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const authHeader = request.headers.get('Authorization');
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Authentication required' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return new Response(JSON.stringify({ error: 'Invalid or expired session' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const { data: member, error: memberError } = await supabase
    .from('founder_members')
    .select('user_id')
    .eq('user_id', userData.user.id)
    .eq('active', true)
    .maybeSingle();
  if (memberError) {
    return new Response(JSON.stringify({ error: 'Founder authorization could not be verified' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  if (!member) {
    return new Response(JSON.stringify({ error: 'Founder authorization required' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  let portfolio;
  try {
    const body = await request.json();
    portfolio = body.portfolio;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON request' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  if (!portfolio || typeof portfolio !== 'object') {
    return new Response(JSON.stringify({ error: 'Portfolio data is required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const members = Array.isArray(portfolio.members) ? portfolio.members : null;
  const projects = Array.isArray(portfolio.projects) ? portfolio.projects : null;
  if (!members || !projects) {
    return new Response(JSON.stringify({ error: 'Members and projects arrays are required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    Boolean(value && typeof value === 'object' && !Array.isArray(value));
  const slugs = members.map((member) => isRecord(member) ? member.slug : null);
  if (slugs.some((slug) => typeof slug !== 'string' || !/^[a-z0-9-]+$/.test(slug)) ||
      new Set(slugs).size !== slugs.length) {
    return new Response(JSON.stringify({ error: 'Member slugs must be unique and URL-safe' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  if (members.some((member) => !isRecord(member) ||
      typeof member.name !== 'string' ||
      typeof member.role !== 'string' ||
      !Array.isArray(member.skillGroups) ||
      !Number.isInteger(member.sortOrder) ||
      typeof member.published !== 'boolean')) {
    return new Response(JSON.stringify({ error: 'Member entries are missing required content fields' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  const projectSlugs = projects.map((project) => isRecord(project) ? project.slug : null);
  if (projectSlugs.some((slug) => typeof slug !== 'string' || !/^[a-z0-9-]+$/.test(slug)) ||
      new Set(projectSlugs).size !== projectSlugs.length) {
    return new Response(JSON.stringify({ error: 'Project slugs must be unique and URL-safe' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  if (projects.some((project) => !isRecord(project) ||
      typeof project.title !== 'string' ||
      typeof project.category !== 'string' ||
      typeof project.description !== 'string' ||
      !Array.isArray(project.tags) ||
      !Number.isInteger(project.sortOrder) ||
      typeof project.published !== 'boolean')) {
    return new Response(JSON.stringify({ error: 'Project entries are missing required content fields' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  for (const project of projects) {
    if (typeof project.url === 'string' && project.url.trim()) {
      try {
        const parsed = new URL(project.url);
        if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
      } catch {
        return new Response(JSON.stringify({ error: 'Project URLs must be valid HTTP or HTTPS links' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }
    if (Array.isArray(project.links)) {
      for (const link of project.links) {
        if (link && typeof link.url === 'string') {
          try {
            const parsed = new URL(link.url);
            if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
          } catch {
            return new Response(JSON.stringify({ error: 'Project URLs must be valid HTTP or HTTPS links' }), {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
        }
      }
    }
  }

  const repo = 'muhammadanwarabbas2899-tech/team-portfolio';
  const path = 'data/portfolio.json';
  const current = await fetch(`https://api.github.com/repos/${repo}/contents/${path}?ref=main`, {
    headers: {
      Authorization: `Bearer ${githubToken}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!current.ok) {
    return new Response(JSON.stringify({ error: 'Could not read the current portfolio file' }), {
      status: 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  const currentJson = await current.json();
  const encoded = new TextEncoder().encode(JSON.stringify(portfolio, null, 2) + '\n');
  let binary = '';
  for (let offset = 0; offset < encoded.length; offset += 0x8000) {
    binary += String.fromCharCode(...encoded.subarray(offset, offset + 0x8000));
  }
  const content = btoa(binary);

  const update = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${githubToken}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: 'Update Sixora portfolio content',
      content,
      sha: currentJson.sha,
      branch: 'main',
    }),
  });
  if (!update.ok) {
    const detail = await update.json().catch(() => ({}));
    return new Response(JSON.stringify({
      error: update.status === 409 ? 'GitHub content changed concurrently. Retry the save.' : 'GitHub could not commit the portfolio',
      detail: typeof detail.message === 'string' ? detail.message : undefined,
    }), {
      status: update.status === 409 ? 409 : 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const result = await update.json();
  return new Response(JSON.stringify({ ok: true, commit: result.commit?.sha }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
