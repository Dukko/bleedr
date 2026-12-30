Pod::Spec.new do |s|
  s.name = 'BleedrStore'
  s.version = '1.0.0'
  s.summary = 'StoreKit 2 in-app purchase module for Bleedr AI'
  s.license = 'MIT'
  s.author = 'Bleedr'
  s.homepage = 'https://github.com/Dukko/bleedr'
  s.source = { git: 'https://github.com/Dukko/bleedr' }
  s.platforms = { :ios => '17.0' }
  s.swift_version = '5.9'
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'StoreKit', 'Security'
  s.source_files = '*.swift'
end
