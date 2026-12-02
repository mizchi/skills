# frozen_string_literal: true

require "minitest/autorun"
require "fileutils"
require "open3"
require "rbconfig"
require "tmpdir"

SCRIPT = File.expand_path("validate-skill-frontmatter.rb", __dir__)

class ValidateSkillFrontmatterTest < Minitest::Test
  def run_script(*paths)
    Open3.capture3(RbConfig.ruby, SCRIPT, *paths.map(&:to_s))
  end

  def write_skill(dir, body)
    path = File.join(dir, "SKILL.md")
    File.write(path, body)
    path
  end

  def test_accepts_valid_yaml_frontmatter_with_quoted_colon
    Dir.mktmpdir do |dir|
      skill = write_skill(dir, <<~MD)
        ---
        name: example-skill
        description: "Use when a description contains: a colon."
        ---

        # Example Skill
      MD

      stdout, stderr, status = run_script(skill)

      assert status.success?, stderr
      assert_includes stdout, "skill frontmatter ok (1 files)"
    end
  end

  def test_rejects_invalid_yaml_frontmatter
    Dir.mktmpdir do |dir|
      skill = write_skill(dir, <<~MD)
        ---
        name: broken-skill
        description: Use when a description contains: an unquoted colon.
        ---

        # Broken Skill
      MD

      _stdout, stderr, status = run_script(skill)

      refute status.success?
      assert_includes stderr, "invalid YAML frontmatter"
      assert_includes stderr, "SKILL.md:3"
    end
  end

  def test_rejects_missing_frontmatter
    Dir.mktmpdir do |dir|
      skill = write_skill(dir, "# No Frontmatter\n")

      _stdout, stderr, status = run_script(skill)

      refute status.success?
      assert_includes stderr, "missing YAML frontmatter"
    end
  end

  def test_rejects_non_mapping_frontmatter
    Dir.mktmpdir do |dir|
      skill = write_skill(dir, <<~MD)
        ---
        - name
        - description
        ---

        # Broken Skill
      MD

      _stdout, stderr, status = run_script(skill)

      refute status.success?
      assert_includes stderr, "frontmatter must be a YAML mapping"
    end
  end

  def test_requires_a_root_entrypoint_in_each_tracked_skill_directory
    Dir.mktmpdir do |dir|
      system("git", "init", "-q", dir, exception: true)
      paths = %w[docs/README.md scripts/helper.rb tools/sample/SKILL.md _experiments/draft/guide.md .github/config.yml grouped/nested/SKILL.md]
      paths.each do |path|
        dest = File.join(dir, path)
        FileUtils.mkdir_p(File.dirname(dest))
        File.write(dest, "---\nname: sample\ndescription: Example\n---\n")
      end
      system("git", "-C", dir, "add", ".", exception: true)

      _stdout, stderr, status = Open3.capture3(RbConfig.ruby, SCRIPT, chdir: dir)

      refute status.success?
      assert_includes stderr, "grouped/SKILL.md"
      refute_includes stderr, "tools/SKILL.md"
    end
  end

  def test_requires_nonempty_name_and_description
    Dir.mktmpdir do |dir|
      [["description: Example.", "name"], ["name: example\ndescription: ' '", "description"]].each do |frontmatter, key|
        skill = write_skill(dir, "---\n#{frontmatter}\n---\n")
        _stdout, stderr, status = run_script(skill)

        refute status.success?
        assert_includes stderr, key
      end
    end
  end

  def test_matches_root_directory_to_name_without_practice_suffix
    Dir.mktmpdir do |dir|
      system("git", "init", "-q", dir, exception: true)
      { "metal" => "metal-practice", "cargo" => "rust" }.each do |folder, name|
        skill_dir = FileUtils.mkdir_p(File.join(dir, folder)).first
        write_skill(skill_dir, "---\nname: #{name}\ndescription: Example.\n---\n")
      end
      system("git", "-C", dir, "add", ".", exception: true)

      _stdout, stderr, status = Open3.capture3(RbConfig.ruby, SCRIPT, chdir: dir)

      refute status.success?
      assert_includes stderr, "cargo/SKILL.md"
      assert_includes stderr, "rust"
      refute_includes stderr, "metal/SKILL.md"
    end
  end
end
