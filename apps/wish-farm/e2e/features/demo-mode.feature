Feature: Demo mode
  Demo mode hides every amount on screen in this browser, so the app can be shown without real numbers.
  Names stay, nothing saved changes, and turning it off brings the amounts back.

  Scenario: Demo mode hides every amount, keeps doing so after a reload, and turning it off shows them again
    Given I sign up
    And my plan has cash, pay, a bill and a wish with amounts I'd recognise
    When I go to "Settings"
    And I turn "Demo mode" on
    And I go to "Plan"
    And I see "From cash on hand"
    Then no amount from my plan shows on screen
    And I see "Bike"
    When I switch to the calendar
    Then no amount from my plan shows on screen
    When I go to "Setup"
    Then no amount from my plan shows on screen
    When I open the first thing in my setup
    Then no field shows an amount
    When I go to "Plan"
    And I reload the page
    Then no amount from my plan shows on screen
    When I go to "Settings"
    And I turn "Demo mode" off
    And I go to "Plan"
    And I see "From cash on hand"
    Then the amount "$2,345.67" shows on screen
