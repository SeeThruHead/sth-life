Feature: Signing in again
  An account logs out and back in and finds its settings as it left them. A wrong password is refused.

  Scenario: Logging back in keeps the chosen theme
    Given I sign up
    When I go to "Settings"
    And I choose the "Dark" theme
    Then the "SavePreferences" trace reaches the database through "UpdatePreferences"
    When I log out
    And I log in with the wrong password
    Then I see "That username and password don't match"
    When I log in
    Then I see "Nothing planned yet"
    When I go to "Settings"
    Then the "Dark" theme is chosen
