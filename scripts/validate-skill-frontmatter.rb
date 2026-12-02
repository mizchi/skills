#!/usr/bin/env ruby
# frozen_string_literal: true

require "open3"
require "set"
require "yaml"

Error = Struct.new(:path, :line, :column, :message, keyword_init: true)
NON_SKILL_DIRECTORIES = %w[docs scripts tools].freeze

def skill_directory?(dir)
  !dir.start_with?(".", "_") && !NON_SKILL_DIRECTORIES.include?(dir)
end

def repo_root
  stdout, status = Open3.capture2("git", "rev-parse", "--show-toplevel")
  return nil unless status.success?

  stdout.strip
end

def tracked_files(root)
  return [] unless root

  stdout, status = Open3.capture2(
    "git",
    "-C",
    root,
    "ls-files",
    "-z",
  )
  return [] unless status.success?

  stdout.split("\0")
end

def layout_errors(paths)
  roots = paths.select { |path| path.include?("/") }.map { |path| path.split("/", 2).first }.uniq
  tracked = paths.to_set
  roots.map do |dir|
    next unless skill_directory?(dir)

    entrypoint = "#{dir}/SKILL.md"
    next if tracked.include?(entrypoint)

    Error.new(path: entrypoint, message: "top-level skill directory requires a tracked SKILL.md")
  end.compact
end

def frontmatter_for(path)
  lines = File.readlines(path)
  unless lines.first&.chomp == "---"
    return [nil, Error.new(path: path, line: 1, column: 1, message: "missing YAML frontmatter")]
  end

  close_index = lines[1..]&.find_index { |line| line.chomp == "---" }
  unless close_index
    return [nil, Error.new(path: path, line: 1, column: 1, message: "missing closing frontmatter delimiter")]
  end

  [lines[1...(close_index + 1)].join, nil]
end

def safe_load_yaml(yaml)
  YAML.safe_load(yaml, permitted_classes: [], permitted_symbols: [], aliases: false)
end

def validate(path, expected_dir: nil)
  frontmatter, error = frontmatter_for(path)
  return error if error

  begin
    parsed = safe_load_yaml(frontmatter)
  rescue Psych::SyntaxError => e
    file_line = e.line ? e.line + 1 : nil
    message = "invalid YAML frontmatter: #{e.problem || e.message}"
    return Error.new(path: path, line: file_line, column: e.column, message: message)
  end

  unless parsed.is_a?(Hash)
    return Error.new(
      path: path,
      line: 2,
      column: 1,
      message: "frontmatter must be a YAML mapping",
    )
  end

  %w[name description].each do |key|
    value = parsed[key]
    unless value.is_a?(String) && !value.strip.empty?
      return Error.new(path: path, line: 2, column: 1, message: "#{key} must be a nonempty string")
    end
  end

  name = parsed.fetch("name")
  if expected_dir && name.delete_suffix("-practice") != expected_dir
    return Error.new(path: path, line: 2, column: 1, message: "name #{name.inspect} must match directory #{expected_dir.inspect} after removing the -practice suffix")
  end

  nil
end

def print_error(error)
  location = +"#{error.path}"
  location << ":#{error.line}" if error.line
  location << ":#{error.column}" if error.column
  warn "#{location}: #{error.message}"
end

errors = []
if ARGV.empty?
  root = repo_root
  paths = tracked_files(root)
  errors.concat(layout_errors(paths))
  entries = paths.select { |path| File.basename(path) == "SKILL.md" }.map do |path|
    dir, basename = path.split("/", 2)
    expected_dir = basename == "SKILL.md" && skill_directory?(dir) ? dir : nil
    [File.join(root, path), expected_dir]
  end
else
  entries = ARGV.select { |path| File.basename(path) == "SKILL.md" }.map { |path| [path, nil] }
end
errors.concat(entries.sort_by(&:first).map { |path, dir| validate(path, expected_dir: dir) }.compact)

if errors.empty?
  puts "skill frontmatter ok (#{entries.length} files)"
  exit 0
end

warn "skill frontmatter check failed (#{errors.length} errors)"
errors.each { |error| print_error(error) }
exit 1
