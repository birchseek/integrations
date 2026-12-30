-- Runs in Neovim, in a copy of the example site.
vim.cmd("filetype on")
dofile(vim.env.CONFIG)

local function rules(buffer)
  local codes = vim.tbl_map(function(d) return d.code end, vim.diagnostic.get(buffer))
  table.sort(codes)
  return table.concat(codes, " ")
end
local function until_true(what, check)
  assert(vim.wait(10000, check, 50), "not in time: " .. what)
end
local function open(path)
  vim.cmd.edit(path)
  return vim.api.nvim_get_current_buf()
end

local post = open("content/blog/desk-height.md")
until_true("the first check", function() return rules(post) ~= "" end)
local found = rules(post)
assert(found == "description-short figure-source heading-order image-alt link-broken title-width", found)

for _, case in ipairs({
  { "heading-order", "## What most people get wrong" },
  { "link-broken", "[guide to standing desks](./standing-desks.mdx) has a table for each body height." },
}) do
  local rule, line = case[1], case[2]
  local place = vim.iter(vim.diagnostic.get(post)):find(function(d) return d.code == rule end)
  vim.api.nvim_win_set_cursor(0, { place.lnum + 1, place.col })
  until_true("the quick fix of " .. rule, function()
    vim.lsp.buf.code_action({ apply = true, context = { only = { "quickfix" }, diagnostics = {} } })
    return vim.wait(500, function()
      return vim.api.nvim_buf_get_lines(post, place.lnum, place.lnum + 1, false)[1] == line
    end, 20)
  end)
  until_true("the check after " .. rule, function() return not rules(post):find(rule, 1, true) end)
end

local mdx = open("content/blog/standing-desks.mdx")
until_true("the MDX check", function() return rules(mdx) == "image-alt" end)

local notes = open("docs/notes.md")
vim.wait(1000)
assert(rules(notes) == "", rules(notes))
vim.cmd.SeoCheck()
until_true("the check on request", function() return rules(notes) == "description-missing heading-order" end)

local v = vim.version()
print(("ok: Neovim %d.%d.%d\n"):format(v.major, v.minor, v.patch))
