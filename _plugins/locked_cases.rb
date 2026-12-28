# Encrypts the locked case studies, so that nobody can read them on the published site without the
# password. They are the pages with `locked: true` (assets/locked/). locked-case.js opens them.
#
# The password comes from CASE_PASSWORD, a repository secret on GitHub. It is never written to a file.
# On your own computer it is "local" unless you set one.
require "base64"
require "json"
require "openssl"
require "securerandom"

module LockedCases
  ITERATIONS = 600_000

  class << self
    def encrypt(text)
      cipher = OpenSSL::Cipher.new("aes-256-gcm").encrypt
      cipher.key = key
      iv = cipher.random_iv
      data = cipher.update(text) + cipher.final + cipher.auth_tag
      { iterations: ITERATIONS, salt: salt, iv: iv, data: data }.transform_values { |value| value.is_a?(String) ? Base64.strict_encode64(value) : value }.to_json
    end

    private

    def salt
      @salt ||= SecureRandom.random_bytes(16)
    end

    def key
      @key ||= OpenSSL::KDF.pbkdf2_hmac(password, salt: salt, iterations: ITERATIONS, length: 32, hash: "sha256")
    end

    def password
      given = ENV["CASE_PASSWORD"].to_s.strip
      return given unless given.empty?

      if ENV["GITHUB_ACTIONS"]
        puts "::warning::The locked case studies can't be opened in this build. Add the CASE_PASSWORD repository secret, then re-run this job."
        SecureRandom.hex(32)
      else
        Jekyll.logger.info "Locked cases:", 'open with the password "local"'
        "local"
      end
    end
  end
end

Jekyll::Hooks.register :pages, :post_render do |page|
  page.output = LockedCases.encrypt(page.output) if page.data["locked"]
end
