Feature: Getting started
  A new account opens on an empty plan and can connect an agent from Settings.

  Scenario: A new account sees the empty plan
    Given I sign up
    Then I see "Nothing planned yet"

  Scenario: Switching the theme is saved on the server
    Given I sign up
    When I go to "Settings"
    And I choose the "Dark" theme
    Then the "SavePreferences" trace reaches the database through "UpdatePreferences"

  Scenario: Connecting an agent shows the token once
    Given I sign up
    When I go to "Settings"
    And I create the agent token "Claude Code"
    Then I see "Copy this now. It won't be shown again."
    And the "CreateToken" trace reaches the database through "CreateApiToken"
